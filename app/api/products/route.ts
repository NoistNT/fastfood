import type { NextRequest } from 'next/server';
import type { ProductWithIngredients } from '@/modules/products/types';

import { z } from 'zod';
import { getTranslations } from 'next-intl/server';
import { eq, sql } from 'drizzle-orm';

import { createProductSchema, validateIngredientIds } from '@/modules/products/validation';
import { db } from '@/db/drizzle';
import { products, productIngredients, ingredients } from '@/db/schema';
import { requireAdmin, requireOperationalRole } from '@/lib/auth/guards';
import { verifyCSRFToken, getCSRFTokenFromRequest } from '@/lib/csrf';
import { sanitizeText } from '@/lib/sanitize';
import { apiSuccess, apiError, ERROR_CODES } from '@/lib/api-response';
import { checkDemoMutationLimit } from '@/lib/demo-guard';
import { parseJsonBody } from '@/lib/validation';
import { isForeignKeyViolation } from '@/lib/db-errors';
import { errorMessage, logError } from '@/lib/log-error';

/** GET /api/products — operational product catalog read (staff/admin). */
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

    const productsData = await db
      .select({
        id: products.id,
        name: products.name,
        description: products.description,
        price: products.price,
        available: products.available,
        ingredients: ingredients.name,
        ingredientId: ingredients.id,
      })
      .from(products)
      .leftJoin(productIngredients, eq(products.id, productIngredients.productId))
      .leftJoin(ingredients, eq(productIngredients.ingredientId, ingredients.id))
      .orderBy(products.name);

    // Group by product
    const productMap = new Map<number, Omit<ProductWithIngredients, 'createdAt' | 'updatedAt'>>();
    productsData.forEach((item) => {
      if (!productMap.has(item.id)) {
        productMap.set(item.id, {
          id: item.id,
          name: item.name,
          description: item.description,
          price: item.price,
          available: item.available,
          ingredients: item.ingredients ? [item.ingredients] : [],
          ingredientIds: item.ingredientId ? [item.ingredientId] : [],
        });
      } else {
        const existing = productMap.get(item.id)!;
        if (item.ingredients) {
          existing.ingredients.push(item.ingredients);
        }
        if (item.ingredientId) {
          existing.ingredientIds.push(item.ingredientId);
        }
      }
    });

    const productsWithIngredients = Array.from(productMap.values());
    return apiSuccess(productsWithIngredients);
  } catch (error) {
    logError('products', 'Product catalog fetch failed', { cause: errorMessage(error) });
    return apiError(ERROR_CODES.INTERNAL_ERROR, 'Failed to fetch products', { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const t = await getTranslations('Features.dashboard.products');

  try {
    const demoLimited = await checkDemoMutationLimit(request);
    if (demoLimited) return demoLimited;
    // Admin-only mutation
    const guard = await requireAdmin();
    if (!guard.ok) {
      return apiError(
        guard.reason === 'forbidden' ? ERROR_CODES.FORBIDDEN : ERROR_CODES.UNAUTHORIZED,
        guard.reason === 'forbidden' ? 'Forbidden' : 'Authentication required',
        { status: guard.reason === 'forbidden' ? 403 : 401 }
      );
    }

    // CSRF verification for non-GET requests
    const csrfToken = await getCSRFTokenFromRequest(request);
    if (!csrfToken || !(await verifyCSRFToken(csrfToken))) {
      return apiError(ERROR_CODES.CSRF_INVALID, 'Invalid CSRF token', { status: 403 });
    }

    const body = await parseJsonBody(request);
    if (body === null) {
      return apiError(ERROR_CODES.VALIDATION_ERROR, 'Malformed JSON body', { status: 400 });
    }
    const parsed = createProductSchema.parse(body);

    const ingredientIds =
      parsed.ingredientIds && parsed.ingredientIds.length > 0
        ? await validateIngredientIds(db, parsed.ingredientIds)
        : [];
    if (ingredientIds === null) {
      return apiError(ERROR_CODES.VALIDATION_ERROR, t('invalidIngredients'), { status: 400 });
    }

    const linkCte =
      ingredientIds.length > 0
        ? sql`,
          new_links AS (
            INSERT INTO ${productIngredients} (product_id, ingredient_id)
            SELECT new_product.id, v.ingredient_id
            FROM new_product
            CROSS JOIN (VALUES ${sql.join(
              ingredientIds.map((ingredientId) => sql`(${ingredientId})`),
              sql`, `
            )}) AS v(ingredient_id)
            RETURNING product_id
          )`
        : sql``;
    const result = await db.execute(sql`
      WITH new_product AS (
        INSERT INTO ${products} (name, description, price, available)
        VALUES (
          ${sanitizeText(parsed.name)},
          ${parsed.description ? sanitizeText(parsed.description) : null},
          ${parsed.price},
          ${parsed.available}
        )
        RETURNING ${products.id} AS id
      )${linkCte}
      SELECT id FROM new_product
    `);
    const created = result.rows[0] as { id: number } | undefined;
    if (!created) {
      return apiError(ERROR_CODES.INTERNAL_ERROR, t('createFailed'), { status: 500 });
    }

    return apiSuccess({ product: { id: created.id } }, { status: 201 });
  } catch (error) {
    if (error instanceof z.ZodError) {
      const firstError = error.issues[0];
      return apiError(ERROR_CODES.VALIDATION_ERROR, firstError.message, { status: 400 });
    }
    if (isForeignKeyViolation(error)) {
      return apiError(ERROR_CODES.VALIDATION_ERROR, t('invalidIngredients'), { status: 400 });
    }

    logError('products', 'Product creation failed', { cause: errorMessage(error) });
    return apiError(ERROR_CODES.INTERNAL_ERROR, t('createFailed'), { status: 500 });
  }
}
