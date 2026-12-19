import type { ManualInventoryMovementType } from '@/lib/inventory-movements';

import { eq, inArray, sql, type SQL } from 'drizzle-orm';

import { db } from '@/db/drizzle';
import { inventory, productIngredients, inventoryMovements, orderItem } from '@/db/schema';
import { errorMeta, logError } from '@/lib/log-error';

export interface InventoryShortfall {
  ingredientId: number;
  requested: number;
  available: number;
}

export interface AppliedInventoryDelta {
  inventoryId: string;
  ingredientId: number;
  /** Signed quantity actually applied to stock (negative for order deductions). */
  delta: number;
}

export interface DeductInventoryResult {
  applied: AppliedInventoryDelta[];
  shortfalls: InventoryShortfall[];
}

export interface AdjustStockInput {
  inventoryId: string;
  /** Signed requested delta; manual adjustments clamp at zero. */
  delta: number;
  type: ManualInventoryMovementType;
  reason: string;
  actorId: string;
}

export interface AdjustStockResult {
  inventoryId: string;
  previousQuantity: number;
  newQuantity: number;
  /** Signed quantity actually applied after clamping. */
  adjustment: number;
}

/**
 * One atomic ledger movement writer shared by manual adjustments and order
 * deductions. It expects an `applied` CTE in the same SQL statement exposing
 * `(inventory_id, type, quantity, reason, reference_id, created_by)` and
 * inserts one movement row per applied stock change with the exact signed
 * delta, so neon-http can never commit stock without its ledger row.
 */
function ledgerMovementCte(): SQL {
  return sql`
    INSERT INTO ${inventoryMovements} (inventory_id, type, quantity, reason, reference_id, created_by)
    SELECT inventory_id, type, quantity, reason, reference_id, created_by
    FROM applied
    RETURNING inventory_id
  `;
}

/**
 * Atomically clamps a manual stock adjustment at zero and records the actually
 * applied delta (lock + update + ledger write in one data-modifying CTE).
 * Returns `null` when the inventory row does not exist.
 */
export async function adjustStock(input: AdjustStockInput): Promise<AdjustStockResult | null> {
  const result = await db.execute(sql`
    WITH current AS MATERIALIZED (
      SELECT ${inventory.id} AS id, ${inventory.quantity} AS previous_quantity
      FROM ${inventory}
      WHERE ${inventory.id} = ${input.inventoryId}
      FOR UPDATE
    ),
    updated AS (
      UPDATE ${inventory}
      SET quantity = GREATEST(0, ${inventory.quantity} + ${input.delta}),
          last_updated = now()
      FROM current
      WHERE ${inventory.id} = current.id
      RETURNING ${inventory.id} AS id,
                current.previous_quantity AS previous_quantity,
                ${inventory.quantity} AS new_quantity
    ),
    applied AS (
      SELECT id AS inventory_id,
             ${input.type}::text AS type,
             new_quantity - previous_quantity AS quantity,
             ${input.reason}::text AS reason,
             NULL::text AS reference_id,
             ${input.actorId}::uuid AS created_by
      FROM updated
    ),
    movement AS (${ledgerMovementCte()})
    SELECT id,
           previous_quantity,
           new_quantity,
           new_quantity - previous_quantity AS adjustment
    FROM updated
  `);

  const row = result.rows[0] as
    | {
        id: string;
        previous_quantity: number;
        new_quantity: number;
        adjustment: number;
      }
    | undefined;
  if (!row) return null;

  return {
    inventoryId: row.id,
    previousQuantity: Number(row.previous_quantity),
    newQuantity: Number(row.new_quantity),
    adjustment: Number(row.adjustment),
  };
}

interface OrderDeductionRow {
  ingredient_id: number;
  requested: number;
  available: number | string | null;
  deducted: boolean;
  inventory_id: string | null;
  applied: number | string | null;
}

/**
 * Deducts the ingredients of a placed order from stock and reports any
 * shortfalls. All ingredients are processed by ONE multi-row guarded
 * statement: rows are locked in ingredient order (`FOR UPDATE`), each
 * ingredient whose on-hand stock covers its total requirement is decremented
 * and gets a negative `order` movement, and an ingredient without enough stock
 * is left untouched and reported as a single shortfall with its total
 * requested amount. A statement failure rolls back every deduction and
 * movement, so there is no partial silent state.
 *
 * Granularity: repeated requirements for the same ingredient across order
 * lines/products are aggregated into one requirement per ingredient and thus
 * one movement row per ingredient per order (`reason` = `Order <id>`,
 * `reference_id` = order id).
 */
export async function deductInventoryForOrder(orderId: string): Promise<DeductInventoryResult> {
  try {
    const orderItems = await db
      .select({
        productId: orderItem.productId,
        quantity: orderItem.quantity,
      })
      .from(orderItem)
      .where(eq(orderItem.orderId, orderId));

    // Prefetch all product→ingredient links in one query instead of one query
    // per order item; the all-ingredient deduction stays one atomic statement.
    const productIds = Array.from(new Set(orderItems.map((item) => item.productId)));
    const links =
      productIds.length > 0
        ? await db
            .select({
              productId: productIngredients.productId,
              ingredientId: productIngredients.ingredientId,
            })
            .from(productIngredients)
            .where(inArray(productIngredients.productId, productIds))
        : [];
    const ingredientsByProduct = new Map<number, number[]>();
    for (const link of links) {
      const list = ingredientsByProduct.get(link.productId) ?? [];
      list.push(link.ingredientId);
      ingredientsByProduct.set(link.productId, list);
    }

    const requirementsByIngredient = new Map<number, number>();
    for (const item of orderItems) {
      // 1 unit per ingredient per product, aggregated across repeated lines.
      for (const ingredientId of ingredientsByProduct.get(item.productId) ?? []) {
        requirementsByIngredient.set(
          ingredientId,
          (requirementsByIngredient.get(ingredientId) ?? 0) + item.quantity
        );
      }
    }
    const requirements = Array.from(requirementsByIngredient.entries())
      .map(([ingredientId, requested]) => ({ ingredientId, requested }))
      .sort((a, b) => a.ingredientId - b.ingredientId);
    if (requirements.length === 0) return { applied: [], shortfalls: [] };

    const reason = `Order ${orderId}`;
    const requirementValues = sql.join(
      requirements.map(
        ({ ingredientId, requested }) => sql`(${ingredientId}::integer, ${requested}::integer)`
      ),
      sql`, `
    );
    const result = await db.execute(sql`
      WITH requirements (ingredient_id, requested) AS (
        SELECT ingredient_id, requested
        FROM (VALUES ${requirementValues}) AS v(ingredient_id, requested)
      ),
      locked AS MATERIALIZED (
        SELECT ${inventory.id} AS inventory_id,
               ${inventory.ingredientId} AS ingredient_id,
               ${inventory.quantity} AS available_quantity
        FROM ${inventory}
        INNER JOIN requirements ON requirements.ingredient_id = ${inventory.ingredientId}
        ORDER BY ${inventory.ingredientId}
        FOR UPDATE OF ${inventory}
      ),
      deducted AS (
        UPDATE ${inventory}
        SET quantity = ${inventory.quantity} - requirements.requested,
            last_updated = now()
        FROM locked, requirements
        WHERE ${inventory.id} = locked.inventory_id
          AND requirements.ingredient_id = locked.ingredient_id
          AND locked.available_quantity >= requirements.requested
        RETURNING ${inventory.id} AS inventory_id,
                  ${inventory.ingredientId} AS ingredient_id,
                  requirements.requested AS requested
      ),
      applied AS (
        SELECT inventory_id,
               'order'::text AS type,
               -requested AS quantity,
               ${reason}::text AS reason,
               ${orderId}::text AS reference_id,
               NULL::uuid AS created_by
        FROM deducted
      ),
      movement AS (${ledgerMovementCte()})
      SELECT requirements.ingredient_id,
             requirements.requested,
             COALESCE(locked.available_quantity, 0) AS available,
             (deducted.inventory_id IS NOT NULL) AS deducted,
             locked.inventory_id AS inventory_id,
             COALESCE(-deducted.requested, 0) AS applied
      FROM requirements
      LEFT JOIN locked ON locked.ingredient_id = requirements.ingredient_id
      LEFT JOIN deducted ON deducted.inventory_id = locked.inventory_id
      ORDER BY requirements.ingredient_id
    `);

    const applied: AppliedInventoryDelta[] = [];
    const shortfalls: InventoryShortfall[] = [];
    for (const row of result.rows as unknown as OrderDeductionRow[]) {
      const ingredientId = Number(row.ingredient_id);
      const requested = Number(row.requested);
      if (row.deducted) {
        applied.push({
          inventoryId: String(row.inventory_id),
          ingredientId,
          delta: Number(row.applied),
        });
      } else {
        const available = Number(row.available ?? 0);
        logError('inventory', 'Insufficient stock for order ingredient', {
          orderId,
          ingredientId,
          requested,
          available,
        });
        shortfalls.push({ ingredientId, requested, available });
      }
    }

    return { applied, shortfalls };
  } catch (error) {
    logError('inventory', 'Order inventory deduction failed', errorMeta(error, { orderId }));
    throw new Error('Inventory deduction failed');
  }
}
