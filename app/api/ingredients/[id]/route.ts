import type { NextRequest } from 'next/server';

import { z } from 'zod';
import { sql } from 'drizzle-orm';

import { db } from '@/db/drizzle';
import { ingredients, inventory, productIngredients } from '@/db/schema';
import { requireAdmin } from '@/lib/auth/guards';
import { getCSRFTokenFromRequest, verifyCSRFToken } from '@/lib/csrf';
import { isUniqueViolation } from '@/lib/db-errors';
import { errorMessage, logError } from '@/lib/log-error';
import { apiSuccess, apiError, ERROR_CODES } from '@/lib/api-response';
import { checkDemoMutationLimit } from '@/lib/demo-guard';
import { isValidMoney, MAX_INT4, parseJsonBody, parsePositiveIntId } from '@/lib/validation';

const updateIngredientSchema = z.object({
  name: z.string().trim().min(1).max(120),
  unit: z.string().trim().min(1).max(20),
  price: z
    .string()
    .trim()
    .refine(isValidMoney, { message: 'Price must be a valid non-negative number' }),
  minThreshold: z.number().int().min(0).max(MAX_INT4).optional(),
});

async function guardRequest(request: NextRequest) {
  const guard = await requireAdmin();
  if (!guard.ok) {
    return apiError(
      guard.reason === 'forbidden' ? ERROR_CODES.FORBIDDEN : ERROR_CODES.UNAUTHORIZED,
      guard.reason === 'forbidden' ? 'Forbidden' : 'Authentication required',
      { status: guard.reason === 'forbidden' ? 403 : 401 }
    );
  }
  const token = await getCSRFTokenFromRequest(request);
  if (!token || !(await verifyCSRFToken(token))) {
    return apiError(ERROR_CODES.CSRF_INVALID, 'Invalid CSRF token', { status: 403 });
  }
  return null;
}

export async function PATCH(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  let ingredientId: number | undefined;
  try {
    const demoLimited = await checkDemoMutationLimit(request);
    if (demoLimited) return demoLimited;
    const denied = await guardRequest(request);
    if (denied) return denied;

    const id = parsePositiveIntId((await context.params).id);
    if (!id)
      return apiError(ERROR_CODES.VALIDATION_ERROR, 'Invalid ingredient id', { status: 400 });
    ingredientId = id;

    const body = await parseJsonBody(request);
    if (body === null) {
      return apiError(ERROR_CODES.VALIDATION_ERROR, 'Malformed JSON body', { status: 400 });
    }
    const input = updateIngredientSchema.parse(body);

    const thresholdSet =
      input.minThreshold !== undefined ? sql`, min_threshold = ${input.minThreshold}` : sql``;
    const result = await db.execute(sql`
      WITH updated_ingredient AS (
        UPDATE ${ingredients}
        SET name = ${input.name},
            unit = ${input.unit},
            price = ${input.price},
            updated_at = now()
        WHERE ${ingredients.id} = ${id}
        RETURNING ${ingredients.id} AS id
      ),
      updated_inventory AS (
        UPDATE ${inventory}
        SET unit = ${input.unit},
            updated_at = now()${thresholdSet}
        WHERE ${inventory.ingredientId} IN (SELECT id FROM updated_ingredient)
        RETURNING ${inventory.id}
      )
      SELECT
        (SELECT id FROM updated_ingredient) AS id,
        EXISTS (SELECT 1 FROM updated_inventory) AS inventory_updated
    `);
    const row = result.rows[0] as { id: number | null } | undefined;
    if (row?.id === null || row?.id === undefined) {
      return apiError(ERROR_CODES.NOT_FOUND, 'Ingredient not found', { status: 404 });
    }

    return apiSuccess({ id });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return apiError(ERROR_CODES.VALIDATION_ERROR, 'Invalid ingredient input', { status: 400 });
    }
    if (isUniqueViolation(error)) {
      return apiError(ERROR_CODES.VALIDATION_ERROR, 'Ingredient already exists', { status: 400 });
    }
    logError('inventory', 'Ingredient update failed', {
      ingredientId,
      cause: errorMessage(error),
    });
    return apiError(ERROR_CODES.INTERNAL_ERROR, 'Failed to update ingredient', { status: 500 });
  }
}

export async function DELETE(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  let ingredientId: number | undefined;
  try {
    const demoLimited = await checkDemoMutationLimit(request);
    if (demoLimited) return demoLimited;
    const denied = await guardRequest(request);
    if (denied) return denied;

    const id = parsePositiveIntId((await context.params).id);
    if (!id)
      return apiError(ERROR_CODES.VALIDATION_ERROR, 'Invalid ingredient id', { status: 400 });
    ingredientId = id;

    // Lock the ingredient row first so a concurrent product-link insert (FK
    // KEY SHARE lock on the parent row) cannot slip between the NOT EXISTS
    // check and the cascade delete. Both statements share one batch transaction.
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
      return apiSuccess({ id, deleted: true });
    }
    if (row?.ingredient_exists) {
      return apiError(
        ERROR_CODES.VALIDATION_ERROR,
        'Ingredient is used by a product and cannot be deleted',
        { status: 400 }
      );
    }
    return apiError(ERROR_CODES.NOT_FOUND, 'Ingredient not found', { status: 404 });
  } catch (error) {
    logError('inventory', 'Ingredient deletion failed', {
      ingredientId,
      cause: errorMessage(error),
    });
    return apiError(ERROR_CODES.INTERNAL_ERROR, 'Failed to delete ingredient', { status: 500 });
  }
}
