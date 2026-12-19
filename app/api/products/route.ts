import type { NextRequest } from 'next/server';

import { getTranslations } from 'next-intl/server';

import { createProduct, listProducts } from '@/modules/products/catalog';
import { authorizeMutation, authorizeRole, readJsonBody, routeError } from '@/lib/api-route';
import { apiSuccess, apiError, ERROR_CODES } from '@/lib/api-response';

/** GET /api/products — operational product catalog read (staff/admin). */
export async function GET() {
  try {
    const auth = await authorizeRole('operational');
    if (!auth.ok) return auth.response;

    const products = await listProducts();
    return apiSuccess(products);
  } catch (error) {
    return routeError(error, {
      scope: 'products',
      logMessage: 'Product catalog fetch failed',
      fallbackMessage: 'Failed to fetch products',
      mapZod: false,
    });
  }
}

export async function POST(request: NextRequest) {
  const t = await getTranslations('Features.dashboard.products');

  try {
    const auth = await authorizeMutation(request, { role: 'admin' });
    if (!auth.ok) return auth.response;

    const parsed = await readJsonBody(request);
    if (!parsed.ok) return parsed.response;

    const result = await createProduct(parsed.body);
    if (!result.ok) {
      if (result.error.code === 'invalid_ingredients') {
        return apiError(ERROR_CODES.VALIDATION_ERROR, t('invalidIngredients'), { status: 400 });
      }
      return apiError(ERROR_CODES.VALIDATION_ERROR, result.error.message, { status: 400 });
    }

    return apiSuccess({ product: result.product }, { status: 201 });
  } catch (error) {
    return routeError(error, {
      scope: 'products',
      logMessage: 'Product creation failed',
      fallbackMessage: t('createFailed'),
      mapZod: false,
    });
  }
}
