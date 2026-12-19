import { apiError, ERROR_CODES } from '@/lib/api-response';
import { isUniqueViolation } from '@/lib/db-errors';

export function ingredientExistsError() {
  return apiError(ERROR_CODES.VALIDATION_ERROR, 'Ingredient already exists', { status: 400 });
}

export function mapIngredientUniqueViolation(error: unknown) {
  return isUniqueViolation(error) ? ingredientExistsError() : null;
}
