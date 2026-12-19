import type { NextRequest } from 'next/server';

import { getTranslations } from 'next-intl/server';

import { archiveProduct } from '@/modules/products/catalog';
import { authorizeMutation, routeError } from '@/lib/api-route';
import { apiSuccess, apiError, ERROR_CODES } from '@/lib/api-response';
import { parsePositiveIntId } from '@/lib/validation';

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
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

    const result = await archiveProduct(productId);
    if (!result.ok) {
      return apiError(ERROR_CODES.NOT_FOUND, 'Product not found', { status: 404 });
    }

    return apiSuccess({});
  } catch (error) {
    return routeError(error, {
      scope: 'products',
      logMessage: 'Product archive failed',
      meta: { productId },
      fallbackMessage: t('deleteFailed'),
      mapZod: false,
    });
  }
}
