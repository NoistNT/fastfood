import type { ProductWithIngredients } from '@/modules/products/types';

import { ProductsDashboard } from '@/modules/dashboard/components/products-dashboard';

export async function getProducts(): Promise<ProductWithIngredients[]> {
  try {
    // Use direct database query instead of API call
    const { db } = await import('@/db/drizzle');
    const { products, productIngredients, ingredients } = await import('@/db/schema');
    const { eq } = await import('drizzle-orm');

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
    const productMap = new Map();
    productsData.forEach((item) => {
      if (!productMap.has(item.id)) {
        productMap.set(item.id, {
          ...item,
          ingredients: item.ingredients ? [item.ingredients] : [],
          ingredientIds: item.ingredientId ? [item.ingredientId] : [],
        });
      } else {
        if (item.ingredients) {
          productMap.get(item.id).ingredients.push(item.ingredients);
        }
        if (item.ingredientId) {
          productMap.get(item.id).ingredientIds.push(item.ingredientId);
        }
      }
    });

    return Array.from(productMap.values());
  } catch (_error) {
    // Fallback to empty array if query fails
    return [];
  }
}

export default async function ProductsPage() {
  const products = await getProducts();

  return <ProductsDashboard initialProducts={products} />;
}
