import type { IngredientOption, ProductWithIngredients } from '@/modules/products/types';

import { asc, eq } from 'drizzle-orm';

import { db } from '@/db/drizzle';
import { ingredients, productIngredients, products } from '@/db/schema';

export async function getProducts(): Promise<ProductWithIngredients[]> {
  try {
    const productsData = await db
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
    for (const item of productsData) {
      const existing = productMap.get(item.id);
      if (!existing) {
        productMap.set(item.id, {
          id: item.id,
          name: item.name,
          description: item.description,
          price: item.price,
          available: item.available,
          createdAt: item.createdAt,
          updatedAt: item.updatedAt,
          ingredients: item.ingredients ? [item.ingredients] : [],
          ingredientIds: item.ingredientId ? [item.ingredientId] : [],
        });
      } else {
        if (item.ingredients) {
          existing.ingredients.push(item.ingredients);
        }
        if (item.ingredientId) {
          existing.ingredientIds.push(item.ingredientId);
        }
      }
    }

    return Array.from(productMap.values());
  } catch (_error) {
    // Fallback to empty array if query fails
    return [];
  }
}

export async function getIngredientOptions(): Promise<IngredientOption[]> {
  try {
    return await db
      .select({
        id: ingredients.id,
        name: ingredients.name,
        unit: ingredients.unit,
      })
      .from(ingredients)
      .orderBy(asc(ingredients.name));
  } catch (_error) {
    return [];
  }
}
