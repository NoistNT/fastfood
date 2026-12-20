import type { IngredientOption } from '@/modules/products/types';

import { asc, desc, eq, sql, type SQL } from 'drizzle-orm';
import { z } from 'zod';

import { db } from '@/db/drizzle';
import { ingredients, inventory, productIngredients } from '@/db/schema';
import { isUniqueViolation } from '@/lib/db-errors';
import { getStockStatus } from '@/lib/inventory-status';
import { errorMeta, logError } from '@/lib/log-error';
import { isValidMoney, moneyToCents } from '@/lib/money';
import { MAX_INT4 } from '@/lib/validation';

const ingredientFields = {
  name: z.string().trim().min(1).max(120),
  unit: z.string().trim().min(1).max(20),
  price: z
    .string()
    .trim()
    .refine(isValidMoney, { message: 'Price must be a valid non-negative number' }),
};

export const createIngredientSchema = z.object({
  ...ingredientFields,
  minThreshold: z.number().int().min(0).max(MAX_INT4).default(10),
});

export const updateIngredientSchema = z.object({
  ...ingredientFields,
  minThreshold: z.number().int().min(0).max(MAX_INT4).optional(),
});

export type IngredientFailure =
  | { code: 'validation'; message: string }
  | { code: 'duplicate' }
  | { code: 'not_found' }
  | { code: 'in_use' };

export type CreateIngredientResult =
  | { ok: true; ingredient: { id: number; name: string } }
  | { ok: false; error: Extract<IngredientFailure, { code: 'validation' | 'duplicate' }> };

export type UpdateIngredientResult =
  | { ok: true }
  | {
      ok: false;
      error: Extract<IngredientFailure, { code: 'validation' | 'duplicate' | 'not_found' }>;
    };

export type DeleteIngredientResult =
  { ok: true } | { ok: false; error: Extract<IngredientFailure, { code: 'not_found' | 'in_use' }> };

function validationFailure(
  error: z.ZodError,
  message?: string
): { ok: false; error: { code: 'validation'; message: string } } {
  return {
    ok: false,
    error: {
      code: 'validation',
      message: message ?? error.issues[0]?.message ?? 'Invalid ingredient input',
    },
  };
}

function duplicateFailure(): { ok: false; error: { code: 'duplicate' } } {
  return { ok: false, error: { code: 'duplicate' } };
}

function notFoundFailure(): { ok: false; error: { code: 'not_found' } } {
  return { ok: false, error: { code: 'not_found' } };
}

/** Ingredient choices for catalog forms, ordered by name. */
export async function listIngredients(): Promise<IngredientOption[]> {
  return db
    .select({
      id: ingredients.id,
      name: ingredients.name,
      unit: ingredients.unit,
    })
    .from(ingredients)
    .orderBy(asc(ingredients.name));
}

/**
 * Adds an ingredient to the catalog along with its zero-stock inventory row in
 * one atomic statement. Case-insensitive duplicate names return a `duplicate`
 * failure both before the insert and when the unique index catches a race.
 */
export async function createIngredient(input: unknown): Promise<CreateIngredientResult> {
  const parsedResult = createIngredientSchema.safeParse(input);
  if (!parsedResult.success) return validationFailure(parsedResult.error);
  const parsed = parsedResult.data;

  try {
    const [existing] = await db
      .select({ id: ingredients.id })
      .from(ingredients)
      .where(sql`lower(${ingredients.name}) = ${parsed.name.toLowerCase()}`)
      .limit(1);
    if (existing) return duplicateFailure();

    // Single atomic statement: the companion inventory row cannot fail
    // independently, so no orphan ingredient can ever linger and no
    // compensation delete exists to fail in turn.
    const result = await db.execute(sql`
      WITH new_ingredient AS (
        INSERT INTO ${ingredients} (name, unit, price)
        VALUES (${parsed.name}, ${parsed.unit}, ${parsed.price})
        RETURNING id, name
      ),
      new_stock AS (
        INSERT INTO ${inventory} (ingredient_id, quantity, min_threshold, unit)
        SELECT id, 0, ${parsed.minThreshold}, ${parsed.unit} FROM new_ingredient
      )
      SELECT id, name FROM new_ingredient
    `);
    const created = result.rows[0] as { id: number; name: string } | undefined;
    if (!created) throw new Error('Ingredient creation returned no row');

    return { ok: true, ingredient: created };
  } catch (error) {
    if (isUniqueViolation(error)) return duplicateFailure();
    throw error;
  }
}

/** Updates the ingredient and its companion inventory row in one atomic CTE. */
export async function updateIngredient(
  id: number,
  input: unknown
): Promise<UpdateIngredientResult> {
  const parsedResult = updateIngredientSchema.safeParse(input);
  if (!parsedResult.success)
    return validationFailure(parsedResult.error, 'Invalid ingredient input');
  const parsed = parsedResult.data;

  try {
    const thresholdSet =
      parsed.minThreshold !== undefined ? sql`, min_threshold = ${parsed.minThreshold}` : sql``;
    const result = await db.execute(sql`
      WITH updated_ingredient AS (
        UPDATE ${ingredients}
        SET name = ${parsed.name},
            unit = ${parsed.unit},
            price = ${parsed.price},
            updated_at = now()
        WHERE ${ingredients.id} = ${id}
        RETURNING ${ingredients.id} AS id
      ),
      updated_inventory AS (
        UPDATE ${inventory}
        SET unit = ${parsed.unit},
            updated_at = now()${thresholdSet}
        WHERE ${inventory.ingredientId} IN (SELECT id FROM updated_ingredient)
        RETURNING ${inventory.id}
      )
      SELECT
        (SELECT id FROM updated_ingredient) AS id,
        EXISTS (SELECT 1 FROM updated_inventory) AS inventory_updated
    `);
    const row = result.rows[0] as { id: number | null } | undefined;
    if (row?.id === null || row?.id === undefined) return notFoundFailure();

    return { ok: true };
  } catch (error) {
    if (isUniqueViolation(error)) return duplicateFailure();
    throw error;
  }
}

/**
 * Deletes an ingredient when no product links it. Locks the ingredient row
 * first so a concurrent product-link insert (FK KEY SHARE lock on the parent
 * row) cannot slip between the NOT EXISTS check and the cascade delete. Both
 * statements share one batch transaction.
 */
export async function deleteIngredient(id: number): Promise<DeleteIngredientResult> {
  const batchResults = await db.batch([
    db.execute(sql`
      SELECT ${ingredients.id}
      FROM ${ingredients}
      WHERE ${ingredients.id} = ${id}
      FOR UPDATE
    `),
    db.execute(sql`
      WITH target AS (
        SELECT ${ingredients.id} AS id
        FROM ${ingredients}
        WHERE ${ingredients.id} = ${id}
      ),
      deleted AS (
        DELETE FROM ${ingredients}
        WHERE ${ingredients.id} IN (SELECT id FROM target)
          AND NOT EXISTS (
            SELECT 1
            FROM ${productIngredients}
            WHERE ${productIngredients.ingredientId} = ${id}
          )
        RETURNING ${ingredients.id} AS id
      )
      SELECT
        (SELECT id FROM deleted) AS deleted_id,
        EXISTS (SELECT 1 FROM target) AS ingredient_exists
    `),
  ]);
  const result = batchResults[1] as { rows: Record<string, unknown>[] };
  const row = result.rows[0] as
    { deleted_id: number | null; ingredient_exists: boolean } | undefined;
  if (row?.deleted_id !== null && row?.deleted_id !== undefined) {
    return { ok: true };
  }
  if (row?.ingredient_exists) {
    return { ok: false, error: { code: 'in_use' } };
  }
  return notFoundFailure();
}

/**
 * SQL predicate for inventory rows needing attention (out or low), the
 * set-based mirror of `getStockStatus(...) !== 'normal'`. Low-stock alerts and
 * dashboard attention counts share this predicate; inventory stats split out
 * `out` from `low` using the same classifier.
 */
export function stockNeedsAttentionSql(): SQL {
  return sql`(${inventory.quantity} = 0 OR ${inventory.quantity} <= ${inventory.minThreshold})`;
}

export interface InventoryItem {
  id: string;
  ingredientId: number;
  ingredientName: string;
  quantity: number;
  minThreshold: number;
  unit: string;
  price: string;
  lastUpdated: Date;
}

export interface InventoryStatsData {
  totalItems: number;
  lowStockItems: number;
  totalValue: number;
  outOfStockItems: number;
}

export interface LowStockAlertItem {
  id: string;
  ingredientName: string;
  currentStock: number;
  minThreshold: number;
  unit: string;
}

/**
 * Aggregates inventory counters and stock value from persisted rows.
 * Stock value is quantity × the ingredient's recorded unit price, accumulated
 * in integer cents through money helpers.
 */
export async function getInventoryStats(): Promise<InventoryStatsData> {
  try {
    const rows = await db
      .select({
        quantity: inventory.quantity,
        minThreshold: inventory.minThreshold,
        price: ingredients.price,
      })
      .from(inventory)
      .innerJoin(ingredients, eq(inventory.ingredientId, ingredients.id));

    let lowStockItems = 0;
    let outOfStockItems = 0;
    let totalValueCents = 0;

    for (const row of rows) {
      const status = getStockStatus(row.quantity, row.minThreshold);
      if (status === 'out') {
        outOfStockItems += 1;
      } else if (status === 'low') {
        lowStockItems += 1;
      }
      const unitPriceCents = moneyToCents(row.price);
      if (unitPriceCents !== null) {
        totalValueCents += row.quantity * unitPriceCents;
      }
    }

    return {
      totalItems: rows.length,
      lowStockItems,
      totalValue: totalValueCents / 100,
      outOfStockItems,
    };
  } catch (error) {
    logError('inventory', 'Inventory stats query failed', errorMeta(error));
    throw error;
  }
}

/**
 * Inventory rows for the management table, most recently updated first.
 */
export async function getInventoryItems(): Promise<InventoryItem[]> {
  return await db
    .select({
      id: inventory.id,
      ingredientId: inventory.ingredientId,
      ingredientName: ingredients.name,
      quantity: inventory.quantity,
      minThreshold: inventory.minThreshold,
      unit: inventory.unit,
      price: ingredients.price,
      lastUpdated: inventory.lastUpdated,
    })
    .from(inventory)
    .innerJoin(ingredients, eq(inventory.ingredientId, ingredients.id))
    .orderBy(desc(inventory.lastUpdated));
}

/**
 * Items at or below their minimum threshold are the actionable stock alerts.
 * Ordered most depleted first so the table matches the alert panel.
 */
export async function getLowStockAlerts(): Promise<LowStockAlertItem[]> {
  try {
    return await db
      .select({
        id: inventory.id,
        ingredientName: ingredients.name,
        currentStock: inventory.quantity,
        minThreshold: inventory.minThreshold,
        unit: inventory.unit,
      })
      .from(inventory)
      .innerJoin(ingredients, eq(inventory.ingredientId, ingredients.id))
      .where(stockNeedsAttentionSql())
      .orderBy(asc(inventory.quantity));
  } catch (error) {
    logError('inventory', 'Low stock alerts query failed', errorMeta(error));
    throw error;
  }
}
