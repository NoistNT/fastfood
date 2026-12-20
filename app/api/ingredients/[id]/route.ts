import type { NextRequest } from 'next/server';

import { authorizeMutation, readJsonBody, routeError } from '@/lib/api-route';
import { apiSuccess, apiError, ERROR_CODES } from '@/lib/api-response';
import { parsePositiveIntId } from '@/lib/validation';
import { deleteIngredient, updateIngredient } from '@/modules/products/ingredients';

export async function PATCH(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  let ingredientId: number | undefined;
  try {
    const auth = await authorizeMutation(request, { role: 'admin' });
    if (!auth.ok) return auth.response;

    const id = parsePositiveIntId((await context.params).id);
    if (!id)
      return apiError(ERROR_CODES.VALIDATION_ERROR, 'Invalid ingredient id', { status: 400 });
    ingredientId = id;

    const parsed = await readJsonBody(request);
    if (!parsed.ok) return parsed.response;

    const result = await updateIngredient(id, parsed.body);
    if (!result.ok) {
      if (result.error.code === 'not_found') {
        return apiError(ERROR_CODES.NOT_FOUND, 'Ingredient not found', { status: 404 });
      }
      if (result.error.code === 'duplicate') {
        return apiError(ERROR_CODES.VALIDATION_ERROR, 'Ingredient already exists', {
          status: 400,
        });
      }
      return apiError(ERROR_CODES.VALIDATION_ERROR, result.error.message, { status: 400 });
    }

    return apiSuccess({ id });
  } catch (error) {
    return routeError(error, {
      scope: 'inventory',
      logMessage: 'Ingredient update failed',
      meta: { ingredientId },
      fallbackMessage: 'Failed to update ingredient',
    });
  }
}

export async function DELETE(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  let ingredientId: number | undefined;
  try {
    const auth = await authorizeMutation(request, { role: 'admin' });
    if (!auth.ok) return auth.response;

    const id = parsePositiveIntId((await context.params).id);
    if (!id)
      return apiError(ERROR_CODES.VALIDATION_ERROR, 'Invalid ingredient id', { status: 400 });
    ingredientId = id;

    const result = await deleteIngredient(id);
    if (!result.ok) {
      if (result.error.code === 'in_use') {
        return apiError(
          ERROR_CODES.VALIDATION_ERROR,
          'Ingredient is used by a product and cannot be deleted',
          { status: 400 }
        );
      }
      return apiError(ERROR_CODES.NOT_FOUND, 'Ingredient not found', { status: 404 });
    }

    return apiSuccess({ id, deleted: true });
  } catch (error) {
    return routeError(error, {
      scope: 'inventory',
      logMessage: 'Ingredient deletion failed',
      meta: { ingredientId },
      fallbackMessage: 'Failed to delete ingredient',
      mapZod: false,
    });
  }
}
