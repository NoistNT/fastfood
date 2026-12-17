import type { NextRequest } from 'next/server';

import { z } from 'zod';
import { eq } from 'drizzle-orm';

import { db } from '@/db/drizzle';
import { ingredients, inventory, productIngredients } from '@/db/schema';
import { requireAdmin } from '@/lib/auth/guards';
import { getCSRFTokenFromRequest, verifyCSRFToken } from '@/lib/csrf';
import { isUniqueViolation } from '@/lib/db-errors';
import { apiSuccess, apiError, ERROR_CODES } from '@/lib/api-response';
import { checkDemoMutationLimit } from '@/lib/demo-guard';

const updateIngredientSchema = z.object({
  name: z.string().trim().min(1).max(120),
  unit: z.string().trim().min(1).max(20),
  price: z.string().regex(/^\d+(\.\d{1,2})?$/),
  minThreshold: z.number().int().min(0).optional(),
});

function parseId(value: string): number | null {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
}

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
  try {
    const demoLimited = await checkDemoMutationLimit(request);
    if (demoLimited) return demoLimited;
    const denied = await guardRequest(request);
    if (denied) return denied;

    const id = parseId((await context.params).id);
    if (!id)
      return apiError(ERROR_CODES.VALIDATION_ERROR, 'Invalid ingredient id', { status: 400 });

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return apiError(ERROR_CODES.VALIDATION_ERROR, 'Malformed JSON body', { status: 400 });
    }
    const input = updateIngredientSchema.parse(body);

    await db
      .update(ingredients)
      .set({
        name: input.name,
        unit: input.unit,
        price: input.price,
        updatedAt: new Date(),
      })
      .where(eq(ingredients.id, id));

    await db
      .update(inventory)
      .set({
        ...(input.minThreshold !== undefined ? { minThreshold: input.minThreshold } : {}),
        unit: input.unit,
        updatedAt: new Date(),
      })
      .where(eq(inventory.ingredientId, id));

    return apiSuccess({ id });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return apiError(ERROR_CODES.VALIDATION_ERROR, 'Invalid ingredient input', { status: 400 });
    }
    if (isUniqueViolation(error)) {
      return apiError(ERROR_CODES.VALIDATION_ERROR, 'Ingredient already exists', { status: 400 });
    }
    console.error('Failed to update ingredient:', error);
    return apiError(ERROR_CODES.INTERNAL_ERROR, 'Failed to update ingredient', { status: 500 });
  }
}

export async function DELETE(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    const demoLimited = await checkDemoMutationLimit(request);
    if (demoLimited) return demoLimited;
    const denied = await guardRequest(request);
    if (denied) return denied;

    const id = parseId((await context.params).id);
    if (!id)
      return apiError(ERROR_CODES.VALIDATION_ERROR, 'Invalid ingredient id', { status: 400 });

    const linked = await db
      .select({ productId: productIngredients.productId })
      .from(productIngredients)
      .where(eq(productIngredients.ingredientId, id))
      .limit(1);
    if (linked.length > 0) {
      return apiError(
        ERROR_CODES.VALIDATION_ERROR,
        'Ingredient is used by a product and cannot be deleted',
        { status: 400 }
      );
    }

    await db.delete(ingredients).where(eq(ingredients.id, id));
    return apiSuccess({ id, deleted: true });
  } catch (error) {
    console.error('Failed to delete ingredient:', error);
    return apiError(ERROR_CODES.INTERNAL_ERROR, 'Failed to delete ingredient', { status: 500 });
  }
}
