import type { db } from '@/db/drizzle';

import { inArray } from 'drizzle-orm';
import { z } from 'zod';

import { ingredients } from '@/db/schema';
import { isValidPositiveMoney, MAX_INT4 } from '@/lib/validation';

const ingredientIdSchema = z.number().int().positive().max(MAX_INT4);

const productPriceSchema = z
  .string()
  .trim()
  .refine(isValidPositiveMoney, { message: 'Price must be a valid positive number' });

export const createProductSchema = z.object({
  name: z.string().min(1, 'Name is required'),
  description: z.string().optional(),
  price: productPriceSchema,
  available: z.boolean().optional().default(true),
  ingredientIds: z.array(ingredientIdSchema).optional(),
});

export const updateProductSchema = z.object({
  name: z.string().min(1, 'Name is required').optional(),
  description: z.string().optional(),
  price: productPriceSchema.optional(),
  available: z.boolean().optional(),
  ingredientIds: z.array(ingredientIdSchema).optional(),
});

/**
 * Verifies that every id in `ingredientIds` corresponds to a real ingredient
 * row. Returns a deduplicated list of valid ingredient ids, or `null` when one
 * or more ids do not exist so the caller can reject the request.
 */
export async function validateIngredientIds(
  dbClient: typeof db,
  ingredientIds: number[]
): Promise<number[] | null> {
  const ids = Array.from(new Set(ingredientIds));
  if (ids.length === 0) return [];

  const found = await dbClient
    .select({ id: ingredients.id })
    .from(ingredients)
    .where(inArray(ingredients.id, ids));

  if (found.length !== ids.length) return null;

  return ids;
}
