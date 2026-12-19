import type { NextRequest } from 'next/server';

import { sql } from 'drizzle-orm';
import { z } from 'zod';

import { db } from '@/db/drizzle';
import { inventory, inventoryMovements } from '@/db/schema';
import { requireOperationalRole } from '@/lib/auth/guards';
import { getCSRFTokenFromRequest, verifyCSRFToken } from '@/lib/csrf';
import { apiSuccess, apiError, ERROR_CODES } from '@/lib/api-response';
import { getInventoryItems } from '@/modules/dashboard/inventory-queries';
import { checkDemoMutationLimit } from '@/lib/demo-guard';
import { MANUAL_INVENTORY_MOVEMENT_TYPES } from '@/lib/inventory-movements';
import { MAX_INVENTORY_ADJUSTMENT, parseJsonBody } from '@/lib/validation';
import { errorMessage, logError } from '@/lib/log-error';

const adjustInventorySchema = z.object({
  inventoryId: z.uuid('Invalid inventory ID'),
  quantity: z
    .number()
    .int()
    .min(-MAX_INVENTORY_ADJUSTMENT)
    .max(MAX_INVENTORY_ADJUSTMENT)
    .refine((value) => value !== 0, 'Quantity must not be zero'),
  type: z.enum(MANUAL_INVENTORY_MOVEMENT_TYPES, { error: 'Invalid movement type' }),
  reason: z.string().trim().max(200).optional(),
});

export async function GET() {
  try {
    const guard = await requireOperationalRole();
    if (!guard.ok) {
      return apiError(
        guard.reason === 'forbidden' ? ERROR_CODES.FORBIDDEN : ERROR_CODES.UNAUTHORIZED,
        guard.reason === 'forbidden' ? 'Forbidden' : 'Authentication required',
        { status: guard.reason === 'forbidden' ? 403 : 401 }
      );
    }

    const inventoryItems = await getInventoryItems();
    return apiSuccess(inventoryItems);
  } catch (error) {
    logError('inventory', 'Inventory retrieval failed', { cause: errorMessage(error) });
    return apiError(ERROR_CODES.INTERNAL_ERROR, 'Failed to retrieve inventory', { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  let inventoryId: string | undefined;
  try {
    const demoLimited = await checkDemoMutationLimit(request);
    if (demoLimited) return demoLimited;
    const guard = await requireOperationalRole();
    if (!guard.ok) {
      return apiError(
        guard.reason === 'forbidden' ? ERROR_CODES.FORBIDDEN : ERROR_CODES.UNAUTHORIZED,
        guard.reason === 'forbidden' ? 'Forbidden' : 'Authentication required',
        { status: guard.reason === 'forbidden' ? 403 : 401 }
      );
    }
    const csrfToken = await getCSRFTokenFromRequest(request);
    if (!csrfToken || !(await verifyCSRFToken(csrfToken))) {
      return apiError(ERROR_CODES.CSRF_INVALID, 'Invalid CSRF token', { status: 403 });
    }

    const body = await parseJsonBody(request);
    if (body === null) {
      return apiError(ERROR_CODES.VALIDATION_ERROR, 'Malformed JSON body', { status: 400 });
    }
    const input = adjustInventorySchema.parse(body);
    inventoryId = input.inventoryId;
    const reason = input.reason && input.reason.length > 0 ? input.reason : `Manual ${input.type}`;

    // Single data-modifying CTE: lock the row, clamp stock atomically, and
    // record the movement with the actually applied delta (neon-http has no
    // interactive transactions, so the update and ledger write must be one
    // statement).
    const result = await db.execute(sql`
      WITH current AS MATERIALIZED (
        SELECT ${inventory.id} AS id, ${inventory.quantity} AS quantity
        FROM ${inventory}
        WHERE ${inventory.id} = ${input.inventoryId}
        FOR UPDATE
      ),
      updated AS (
        UPDATE ${inventory}
        SET quantity = GREATEST(0, ${inventory.quantity} + ${input.quantity}),
            last_updated = now()
        FROM current
        WHERE ${inventory.id} = current.id
        RETURNING ${inventory.id} AS id,
                  current.quantity AS previous_quantity,
                  ${inventory.quantity} AS new_quantity
      ),
      movement AS (
        INSERT INTO ${inventoryMovements} (inventory_id, type, quantity, reason, created_by)
        SELECT id,
               ${input.type},
               new_quantity - previous_quantity,
               ${reason},
               ${guard.user.id}
        FROM updated
        RETURNING id
      )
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
    if (!row) {
      return apiError(ERROR_CODES.NOT_FOUND, 'Inventory item not found', { status: 404 });
    }

    const previousQuantity = Number(row.previous_quantity);
    const newQuantity = Number(row.new_quantity);
    const adjustment = Number(row.adjustment);

    return apiSuccess({
      inventoryId: input.inventoryId,
      previousQuantity,
      newQuantity,
      adjustment,
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return apiError(ERROR_CODES.VALIDATION_ERROR, error.issues[0].message, { status: 400 });
    }
    logError('inventory', 'Inventory adjustment failed', {
      inventoryId,
      cause: errorMessage(error),
    });
    return apiError(ERROR_CODES.INTERNAL_ERROR, 'Failed to adjust inventory', { status: 500 });
  }
}
