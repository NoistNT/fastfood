import type { Product } from '@/types/db';

export type { Product };

export type ProductWithIngredients = Product & {
  ingredients: string[];
  ingredientIds: number[];
};

export interface IngredientOption {
  id: number;
  name: string;
  unit: string;
}
