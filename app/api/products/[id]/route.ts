import type { NextRequest } from 'next/server';

import { z } from 'zod';
import { getTranslations } from 'next-intl/server';
import { eq, sql, type SQL } from 'drizzle-orm';

import { updateProductSchema, validateIngredientIds } from '@/modules/products/validation';
import { db } from '@/db/drizzle';
import { products, productIngredients, ingredients } from '@/db/schema';
import { requireAdmin, requireOperationalRole } from '@/lib/auth/guards';
import { verifyCSRFToken, getCSRFTokenFromRequest } from '@/lib/csrf';
import { sanitizeText } from '@/lib/sanitize';
import { apiSuccess, apiError, ERROR_CODES } from '@/lib/api-response';
import { checkDemoMutationLimit } from '@/lib/demo-guard';
import { isForeignKeyViolation } from '@/lib/db-errors';
import { errorMessage, logError } from '@/lib/log-error';
import { parseJsonBody, parsePositiveIntId } from '@/lib/validation';

/** GET /api/products/[id] — operational product read (staff/admin). */
export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  let productId: number | undefined;

  try {
    const guard = await requireOperationalRole();
    if (!guard.ok) {
      return apiError(
        guard.reason === 'forbidden' ? ERROR_CODES.FORBIDDEN : ERROR_CODES.UNAUTHORIZED,
        guard.reason === 'forbidden' ? 'Forbidden' : 'Authentication required',
        { status: guard.reason === 'forbidden' ? 403 : 401 }
      );
    }

    const parsedId = parsePositiveIntId(id);
    if (!parsedId) {
      return apiError(ERROR_CODES.VALIDATION_ERROR, 'Invalid product ID', { status: 400 });
    }
    productId = parsedId;

    const productData = await db
      .select({
        id: products.id,
        name: products.name,
        description: products.description,
        price: products.price,
        available: products.available,
      })
      .from(products)
      .where(eq(products.id, productId))
      .limit(1);

    if (productData.length === 0) {
      return apiError(ERROR_CODES.NOT_FOUND, 'Product not found', { status: 404 });
    }

    const product = productData[0];

    // Get ingredients for this product
    const ingredientData = await db
      .select({
        id: ingredients.id,
        name: ingredients.name,
      })
      .from(productIngredients)
      .innerJoin(ingredients, eq(productIngredients.ingredientId, ingredients.id))
      .where(eq(productIngredients.productId, productId));

    return apiSuccess({
      ...product,
      ingredients: ingredientData,
    });
  } catch (error) {
    logError('products', 'Product fetch failed', {
      productId,
      cause: errorMessage(error),
    });
    return apiError(ERROR_CODES.INTERNAL_ERROR, 'Failed to retrieve product', { status: 500 });
  }
}

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const t = await getTranslations('Features.dashboard.products');
  let productId: number | undefined;

  try {
    const demoLimited = await checkDemoMutationLimit(request);
    if (demoLimited) return demoLimited;
    // Admin-only mutation + CSRF
    const guard = await requireAdmin();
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

    const parsedId = parsePositiveIntId(id);
    if (!parsedId) {
      return apiError(ERROR_CODES.VALIDATION_ERROR, 'Invalid product ID', { status: 400 });
    }
    productId = parsedId;

    const body = await parseJsonBody(request);
    if (body === null) {
      return apiError(ERROR_CODES.VALIDATION_ERROR, 'Malformed JSON body', { status: 400 });
    }
    const parsed = updateProductSchema.parse(body);

    let ingredientIds: number[] | undefined;
    if (parsed.ingredientIds !== undefined) {
      const validated =
        parsed.ingredientIds.length > 0
          ? await validateIngredientIds(db, parsed.ingredientIds)
          : [];
      if (validated === null) {
        return apiError(ERROR_CODES.VALIDATION_ERROR, t('invalidIngredients'), { status: 400 });
      }
      ingredientIds = validated;
    }

    const setFragments: SQL[] = [];
    if (parsed.name !== undefined) {
      setFragments.push(sql`name = ${sanitizeText(parsed.name)}`);
    }
    if (parsed.description !== undefined) {
      setFragments.push(
        sql`description = ${parsed.description ? sanitizeText(parsed.description) : null}`
      );
    }
    if (parsed.price !== undefined) {
      setFragments.push(sql`price = ${parsed.price}`);
    }
    if (parsed.available !== undefined) {
      setFragments.push(sql`available = ${parsed.available}`);
    }

    const updateCte =
      setFragments.length > 0
        ? sql`UPDATE ${products}
            SET ${sql.join(setFragments, sql`, `)}
            WHERE ${products.id} = ${productId}
            RETURNING ${products.id} AS id`
        : sql`SELECT ${products.id} AS id FROM ${products} WHERE ${products.id} = ${productId}`;

    let linkCtes = sql``;
    if (ingredientIds !== undefined) {
      const insertCte =
        ingredientIds.length > 0
          ? sql`,
            inserted_links AS (
              INSERT INTO ${productIngredients} (product_id, ingredient_id)
              SELECT updated.id, v.ingredient_id
              FROM updated
              CROSS JOIN (VALUES ${sql.join(
                ingredientIds.map((ingredientId) => sql`(${ingredientId})`),
                sql`, `
              )}) AS v(ingredient_id)
              RETURNING product_id
            )`
          : sql``;
      linkCtes = sql`,
        deleted_links AS (
          DELETE FROM ${productIngredients}
          WHERE ${productIngredients.productId} = ${productId}
            AND EXISTS (SELECT 1 FROM updated)
        )${insertCte}`;
    }

    let updated: { id: number } | undefined;
    if (ingredientIds === undefined) {
      const result = await db.execute(sql`
        WITH updated AS (${updateCte})
        SELECT id FROM updated
      `);
      updated = result.rows[0] as { id: number } | undefined;
    } else {
      // Lock the product row before replacing links so concurrent PATCHes
      // serialize and the replacing statement sees the latest link set.
      const batchResults = await db.batch([
        db.execute(sql`
          SELECT ${products.id} FROM ${products}
          WHERE ${products.id} = ${productId}
          FOR UPDATE
        `),
        db.execute(sql`
          WITH updated AS (${updateCte})${linkCtes}
          SELECT id FROM updated
        `),
      ]);
      const result = batchResults[1] as { rows: Record<string, unknown>[] };
      updated = result.rows[0] as { id: number } | undefined;
    }
    if (!updated) {
      return apiError(ERROR_CODES.NOT_FOUND, 'Product not found', { status: 404 });
    }

    return apiSuccess({});
  } catch (error) {
    if (error instanceof z.ZodError) {
      const firstError = error.issues[0];
      return apiError(ERROR_CODES.VALIDATION_ERROR, firstError.message, { status: 400 });
    }
    if (isForeignKeyViolation(error)) {
      return apiError(ERROR_CODES.VALIDATION_ERROR, t('invalidIngredients'), { status: 400 });
    }

    logError('products', 'Product update failed', {
      productId,
      cause: errorMessage(error),
    });
    return apiError(ERROR_CODES.INTERNAL_ERROR, t('updateFailed'), { status: 500 });
  }
}
