import type { Product } from '@/types/db';

export type { Product };

export type ProductWithIngredients = Product & {
  ingredients: string[];
  ingredientIds: number[];
};

/** Catalog projection returned by GET /api/products (no timestamps). */
export type ProductCatalogItem = Omit<ProductWithIngredients, 'createdAt' | 'updatedAt'>;

export interface IngredientOption {
  id: number;
  name: string;
  unit: string;
}
