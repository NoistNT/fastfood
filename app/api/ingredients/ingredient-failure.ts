import type { IngredientFailure } from '@/modules/products/ingredients';

import { apiError, ERROR_CODES } from '@/lib/api-response';

export function ingredientFailureResponse(error: IngredientFailure) {
  switch (error.code) {
    case 'not_found':
      return apiError(ERROR_CODES.NOT_FOUND, 'Ingredient not found', { status: 404 });
    case 'duplicate':
      return apiError(ERROR_CODES.VALIDATION_ERROR, 'Ingredient already exists', { status: 400 });
    case 'in_use':
      return apiError(
        ERROR_CODES.VALIDATION_ERROR,
        'Ingredient is used by a product and cannot be deleted',
        { status: 400 }
      );
    case 'validation':
      return apiError(ERROR_CODES.VALIDATION_ERROR, error.message, { status: 400 });
  }
}
