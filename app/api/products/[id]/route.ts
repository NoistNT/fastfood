import type { NextRequest } from 'next/server';

import { getTranslations } from 'next-intl/server';

import { getProductById, updateProduct } from '@/modules/products/catalog';
import { authorizeMutation, authorizeRole, readJsonBody, routeError } from '@/lib/api-route';
import { apiSuccess, apiError, ERROR_CODES } from '@/lib/api-response';
import { parsePositiveIntId } from '@/lib/validation';

/** GET /api/products/[id] — operational product read (staff/admin). */
export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  let productId: number | undefined;

  try {
    const auth = await authorizeRole('operational');
    if (!auth.ok) return auth.response;

    const parsedId = parsePositiveIntId(id);
    if (!parsedId) {
      return apiError(ERROR_CODES.VALIDATION_ERROR, 'Invalid product ID', { status: 400 });
    }
    productId = parsedId;

    const product = await getProductById(productId);
    if (!product) {
      return apiError(ERROR_CODES.NOT_FOUND, 'Product not found', { status: 404 });
    }

    return apiSuccess(product);
  } catch (error) {
    return routeError(error, {
      scope: 'products',
      logMessage: 'Product fetch failed',
      meta: { productId },
      fallbackMessage: 'Failed to retrieve product',
      mapZod: false,
    });
  }
}

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const t = await getTranslations('Features.dashboard.products');
  let productId: number | undefined;

  try {
    const auth = await authorizeMutation(request, { role: 'admin' });
    if (!auth.ok) return auth.response;

    const parsedId = parsePositiveIntId(id);
    if (!parsedId) {
      return apiError(ERROR_CODES.VALIDATION_ERROR, 'Invalid product ID', { status: 400 });
    }
    productId = parsedId;

    const parsed = await readJsonBody(request);
    if (!parsed.ok) return parsed.response;

    const result = await updateProduct(productId, parsed.body);
    if (!result.ok) {
      if (result.error.code === 'not_found') {
        return apiError(ERROR_CODES.NOT_FOUND, 'Product not found', { status: 404 });
      }
      if (result.error.code === 'invalid_ingredients') {
        return apiError(ERROR_CODES.VALIDATION_ERROR, t('invalidIngredients'), { status: 400 });
      }
      return apiError(ERROR_CODES.VALIDATION_ERROR, result.error.message, { status: 400 });
    }

    return apiSuccess({});
  } catch (error) {
    return routeError(error, {
      scope: 'products',
      logMessage: 'Product update failed',
      meta: { productId },
      fallbackMessage: t('updateFailed'),
      mapZod: false,
    });
  }
}
