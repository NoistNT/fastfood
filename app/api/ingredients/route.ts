import type { NextRequest } from 'next/server';

import { asc, sql } from 'drizzle-orm';
import { z } from 'zod';

import { db } from '@/db/drizzle';
import { ingredients, inventory } from '@/db/schema';
import { authorizeMutation, authorizeRole, parseJsonRequest, routeError } from '@/lib/api-route';
import { isUniqueViolation } from '@/lib/db-errors';
import { apiSuccess, apiError, ERROR_CODES } from '@/lib/api-response';
import { isValidMoney, MAX_INT4 } from '@/lib/validation';

export async function GET(_request: NextRequest) {
  try {
    const auth = await authorizeRole('admin');
    if (!auth.ok) return auth.response;

    const allIngredients = await db
      .select({
        id: ingredients.id,
        name: ingredients.name,
        unit: ingredients.unit,
      })
      .from(ingredients)
      .orderBy(asc(ingredients.name));

    return apiSuccess(allIngredients);
  } catch (error) {
    return routeError(error, {
      scope: 'inventory',
      logMessage: 'Ingredient list failed',
      fallbackMessage: 'Failed to retrieve ingredients',
      mapZod: false,
    });
  }
}

const createIngredientSchema = z.object({
  name: z.string().trim().min(1).max(120),
  unit: z.string().trim().min(1).max(20),
  price: z
    .string()
    .trim()
    .refine(isValidMoney, { message: 'Price must be a valid non-negative number' }),
  minThreshold: z.number().int().min(0).max(MAX_INT4).default(10),
});

/**
 * POST /api/ingredients — adds an ingredient to the catalog along with its
 * inventory row (quantity 0) in one atomic statement. ADMIN only.
 */
export async function POST(request: NextRequest) {
  try {
    const auth = await authorizeMutation(request, { role: 'admin' });
    if (!auth.ok) return auth.response;

    const parsed = await parseJsonRequest(request, createIngredientSchema);
    if (!parsed.ok) return parsed.response;
    const input = parsed.data;

    const [existing] = await db
      .select({ id: ingredients.id })
      .from(ingredients)
      .where(sql`lower(${ingredients.name}) = ${input.name.toLowerCase()}`)
      .limit(1);
    if (existing) {
      return apiError(ERROR_CODES.VALIDATION_ERROR, 'Ingredient already exists', { status: 400 });
    }

    // Single atomic statement: the companion inventory row cannot fail
    // independently, so no orphan ingredient can ever linger and no
    // compensation delete exists to fail in turn.
    const result = await db.execute(sql`
      WITH new_ingredient AS (
        INSERT INTO ${ingredients} (name, unit, price)
        VALUES (${input.name}, ${input.unit}, ${input.price})
        RETURNING id, name
      ),
      new_stock AS (
        INSERT INTO ${inventory} (ingredient_id, quantity, min_threshold, unit)
        SELECT id, 0, ${input.minThreshold}, ${input.unit} FROM new_ingredient
      )
      SELECT id, name FROM new_ingredient
    `);
    const [created] = result.rows;
    if (!created) {
      return apiError(ERROR_CODES.INTERNAL_ERROR, 'Failed to create ingredient', { status: 500 });
    }

    return apiSuccess({ ingredient: created }, { status: 201 });
  } catch (error) {
    return routeError(error, {
      scope: 'inventory',
      logMessage: 'Ingredient creation failed',
      fallbackMessage: 'Failed to create ingredient',
      map: (err) =>
        isUniqueViolation(err)
          ? apiError(ERROR_CODES.VALIDATION_ERROR, 'Ingredient already exists', { status: 400 })
          : null,
    });
  }
}
