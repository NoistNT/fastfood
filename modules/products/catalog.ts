import type { IngredientOption, ProductWithIngredients } from '@/modules/products/types';
import type { Product } from '@/types/db';

import { asc, eq, inArray, sql, type SQL } from 'drizzle-orm';
import { z } from 'zod';

import { db } from '@/db/drizzle';
import { ingredients, productIngredients, products } from '@/db/schema';
import { isForeignKeyViolation } from '@/lib/db-errors';
import { sanitizeText } from '@/lib/sanitize';
import { isValidPositiveMoney } from '@/lib/money';
import { MAX_INT4 } from '@/lib/validation';

const ingredientIdSchema = z.number().int().positive().max(MAX_INT4);

const productPriceSchema = z
  .string()
  .trim()
  .refine(isValidPositiveMoney, { message: 'Price must be a valid positive number' });

export const createProductSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Name is required')
    .max(120, 'Name must be 120 characters or less'),
  description: z.string().optional(),
  price: productPriceSchema,
  available: z.boolean().optional().default(true),
  ingredientIds: z.array(ingredientIdSchema).optional(),
});

export const updateProductSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Name is required')
    .max(120, 'Name must be 120 characters or less')
    .optional(),
  description: z.string().optional(),
  price: productPriceSchema.optional(),
  available: z.boolean().optional(),
  ingredientIds: z.array(ingredientIdSchema).optional(),
});

export type ProductDetail = Pick<Product, 'id' | 'name' | 'description' | 'price' | 'available'> & {
  ingredients: { id: number; name: string }[];
};

export type ProductInputError =
  { code: 'validation'; message: string } | { code: 'invalid_ingredients' };

export type UpdateProductError = ProductInputError | { code: 'not_found' };

export type UpdateProductResult = { ok: true } | { ok: false; error: UpdateProductError };

export type CreateProductResult =
  { ok: true; product: { id: number } } | { ok: false; error: ProductInputError };

export type ProductArchiveResult = { ok: true } | { ok: false; error: { code: 'not_found' } };

function validationFailure(error: z.ZodError): {
  ok: false;
  error: { code: 'validation'; message: string };
} {
  return {
    ok: false,
    error: {
      code: 'validation',
      message: error.issues[0]?.message ?? 'Invalid product input',
    },
  };
}

function invalidIngredientsFailure(): {
  ok: false;
  error: { code: 'invalid_ingredients' };
} {
  return { ok: false, error: { code: 'invalid_ingredients' } };
}

function notFoundFailure(): { ok: false; error: { code: 'not_found' } } {
  return { ok: false, error: { code: 'not_found' } };
}

function ingredientLinkValues(ingredientIds: number[]): SQL {
  return sql.join(
    ingredientIds.map((ingredientId) => sql`(${ingredientId})`),
    sql`, `
  );
}

/**
 * Verifies that every id in `ingredientIds` corresponds to a real ingredient
 * row. Returns a deduplicated list of valid ingredient ids, or `null` when one
 * or more ids do not exist so the caller can reject the request.
 */
async function resolveIngredientIds(ingredientIds: number[]): Promise<number[] | null> {
  const ids = Array.from(new Set(ingredientIds));
  if (ids.length === 0) return [];

  const found = await db
    .select({ id: ingredients.id })
    .from(ingredients)
    .where(inArray(ingredients.id, ids));

  if (found.length !== ids.length) return null;

  return ids;
}

/** Product catalog projection shared by the products page and GET /api/products. */
export async function listProducts(): Promise<ProductWithIngredients[]> {
  const rows = await db
    .select({
      id: products.id,
      name: products.name,
      description: products.description,
      price: products.price,
      available: products.available,
      createdAt: products.createdAt,
      updatedAt: products.updatedAt,
      ingredients: ingredients.name,
      ingredientId: ingredients.id,
    })
    .from(products)
    .leftJoin(productIngredients, eq(products.id, productIngredients.productId))
    .leftJoin(ingredients, eq(productIngredients.ingredientId, ingredients.id))
    .orderBy(products.name);

  const productMap = new Map<number, ProductWithIngredients>();
  for (const row of rows) {
    const existing = productMap.get(row.id);
    if (!existing) {
      productMap.set(row.id, {
        id: row.id,
        name: row.name,
        description: row.description,
        price: row.price,
        available: row.available,
        createdAt: row.createdAt,
        updatedAt: row.updatedAt,
        ingredients: row.ingredients ? [row.ingredients] : [],
        ingredientIds: row.ingredientId ? [row.ingredientId] : [],
      });
      continue;
    }
    if (row.ingredients) {
      existing.ingredients.push(row.ingredients);
    }
    if (row.ingredientId) {
      existing.ingredientIds.push(row.ingredientId);
    }
  }

  return Array.from(productMap.values());
}

/** Ingredient choices for the product form dialog, ordered by name. */
export async function listIngredientOptions(): Promise<IngredientOption[]> {
  return db
    .select({
      id: ingredients.id,
      name: ingredients.name,
      unit: ingredients.unit,
    })
    .from(ingredients)
    .orderBy(asc(ingredients.name));
}

/** Single product with its linked ingredients, or null when it does not exist. */
export async function getProductById(productId: number): Promise<ProductDetail | null> {
  const rows = await db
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

  const product = rows[0];
  if (!product) return null;

  const linkedIngredients = await db
    .select({
      id: ingredients.id,
      name: ingredients.name,
    })
    .from(productIngredients)
    .innerJoin(ingredients, eq(productIngredients.ingredientId, ingredients.id))
    .where(eq(productIngredients.productId, productId));

  return {
    ...product,
    ingredients: linkedIngredients,
  };
}

/**
 * Creates a product and its ingredient links atomically (single data-modifying
 * CTE — neon-http has no interactive transactions). Invalid input, unknown
 * ingredient ids, and link foreign-key races return domain failures; unexpected
 * database failures propagate to the caller.
 */
export async function createProduct(input: unknown): Promise<CreateProductResult> {
  const parsedResult = createProductSchema.safeParse(input);
  if (!parsedResult.success) return validationFailure(parsedResult.error);
  const parsed = parsedResult.data;

  try {
    const ingredientIds = parsed.ingredientIds
      ? await resolveIngredientIds(parsed.ingredientIds)
      : [];
    if (ingredientIds === null) return invalidIngredientsFailure();

    const linkCte =
      ingredientIds.length > 0
        ? sql`,
          new_links AS (
            INSERT INTO ${productIngredients} (product_id, ingredient_id)
            SELECT new_product.id, v.ingredient_id
            FROM new_product
            CROSS JOIN (VALUES ${ingredientLinkValues(ingredientIds)}) AS v(ingredient_id)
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
    if (!created) throw new Error('Product creation returned no row');

    return { ok: true, product: { id: created.id } };
  } catch (error) {
    if (isForeignKeyViolation(error)) return invalidIngredientsFailure();
    throw error;
  }
}

/**
 * Updates product fields and replaces ingredient links when provided. The
 * link-replacing path locks the product row first so concurrent PATCHes
 * serialize and each replacement sees the latest link set. Missing products
 * return not_found; invalid input/unknown ingredients return domain failures.
 */
export async function updateProduct(
  productId: number,
  input: unknown
): Promise<UpdateProductResult> {
  const parsedResult = updateProductSchema.safeParse(input);
  if (!parsedResult.success) return validationFailure(parsedResult.error);
  const parsed = parsedResult.data;

  try {
    let ingredientIds: number[] | undefined;
    if (parsed.ingredientIds !== undefined) {
      const validated = parsed.ingredientIds
        ? await resolveIngredientIds(parsed.ingredientIds)
        : [];
      if (validated === null) return invalidIngredientsFailure();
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
              CROSS JOIN (VALUES ${ingredientLinkValues(ingredientIds)}) AS v(ingredient_id)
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
    if (!updated) return notFoundFailure();

    return { ok: true };
  } catch (error) {
    if (isForeignKeyViolation(error)) return invalidIngredientsFailure();
    throw error;
  }
}

/** Archives a product by marking it unavailable; never hard-deletes. */
export async function archiveProduct(productId: number): Promise<ProductArchiveResult> {
  const updated = await db
    .update(products)
    .set({ available: false })
    .where(eq(products.id, productId))
    .returning({ id: products.id });
  if (updated.length === 0) return notFoundFailure();

  return { ok: true };
}
