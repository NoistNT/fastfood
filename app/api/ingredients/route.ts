import type { NextRequest } from 'next/server';

import { authorizeMutation, authorizeRole, readJsonBody, routeError } from '@/lib/api-route';
import { apiSuccess, apiError, ERROR_CODES } from '@/lib/api-response';
import { createIngredient, listIngredients } from '@/modules/products/ingredients';

export async function GET(_request: NextRequest) {
  try {
    const auth = await authorizeRole('admin');
    if (!auth.ok) return auth.response;

    const allIngredients = await listIngredients();
    return apiSuccess(allIngredients);
  } catch (error) {
    return routeError(error, {
      scope: 'inventory',
      logMessage: 'Ingredient list failed',
      fallbackMessage: 'Failed to retrieve ingredients',
      mapZod: false,
    });
  }
}

/** POST /api/ingredients — adds an ingredient to the catalog along with its zero-stock inventory row. */
export async function POST(request: NextRequest) {
  try {
    const auth = await authorizeMutation(request, { role: 'admin' });
    if (!auth.ok) return auth.response;

    const parsed = await readJsonBody(request);
    if (!parsed.ok) return parsed.response;

    const result = await createIngredient(parsed.body);
    if (!result.ok) {
      if (result.error.code === 'duplicate') {
        return apiError(ERROR_CODES.VALIDATION_ERROR, 'Ingredient already exists', {
          status: 400,
        });
      }
      return apiError(ERROR_CODES.VALIDATION_ERROR, result.error.message, { status: 400 });
    }

    return apiSuccess({ ingredient: result.ingredient }, { status: 201 });
  } catch (error) {
    return routeError(error, {
      scope: 'inventory',
      logMessage: 'Ingredient creation failed',
      fallbackMessage: 'Failed to create ingredient',
    });
  }
}
