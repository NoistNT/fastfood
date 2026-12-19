import type { Product } from '@/types/db';

export type { Product };

export type ProductWithIngredients = Product & {
  ingredients: string[];
  ingredientIds: number[];
};

/** Client catalog item projection (timestamps are not required by the product UI). */
export type ProductCatalogItem = Omit<ProductWithIngredients, 'createdAt' | 'updatedAt'>;

export interface IngredientOption {
  id: number;
  name: string;
  unit: string;
}
