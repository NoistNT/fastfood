import type { NextRequest } from 'next/server';

import { getTranslations } from 'next-intl/server';

import { getProductById, updateProduct } from '@/modules/products/catalog';
import { requireAdmin, requireOperationalRole } from '@/lib/auth/guards';
import { verifyCSRFToken, getCSRFTokenFromRequest } from '@/lib/csrf';
import { apiSuccess, apiError, ERROR_CODES } from '@/lib/api-response';
import { checkDemoMutationLimit } from '@/lib/demo-guard';
import { errorMeta, logError } from '@/lib/log-error';
import { parseJsonBody, parsePositiveIntId } from '@/lib/validation';

/** GET /api/products/[id] — operational product read (staff/admin). */
export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  let productId: number | undefined;

  try {
    const guard = await requireOperationalRole();
    if (!guard.ok) {
      return apiError(
        guard.reason === 'forbidden' ? ERROR_CODES.FORBIDDEN : ERROR_CODES.UNAUTHORIZED,
        guard.reason === 'forbidden' ? 'Forbidden' : 'Authentication required',
        { status: guard.reason === 'forbidden' ? 403 : 401 }
      );
    }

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
    logError('products', 'Product fetch failed', errorMeta(error, { productId }));
    return apiError(ERROR_CODES.INTERNAL_ERROR, 'Failed to retrieve product', { status: 500 });
  }
}

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const t = await getTranslations('Features.dashboard.products');
  let productId: number | undefined;

  try {
    const demoLimited = await checkDemoMutationLimit(request);
    if (demoLimited) return demoLimited;
    // Admin-only mutation + CSRF
    const guard = await requireAdmin();
    if (!guard.ok) {
      return apiError(
        guard.reason === 'forbidden' ? ERROR_CODES.FORBIDDEN : ERROR_CODES.UNAUTHORIZED,
        guard.reason === 'forbidden' ? 'Forbidden' : 'Authentication required',
        { status: guard.reason === 'forbidden' ? 403 : 401 }
      );
    }

    const csrfToken = await getCSRFTokenFromRequest(request);
    if (!csrfToken || !(await verifyCSRFToken(csrfToken))) {
      return apiError(ERROR_CODES.CSRF_INVALID, 'Invalid CSRF token', { status: 403 });
    }

    const parsedId = parsePositiveIntId(id);
    if (!parsedId) {
      return apiError(ERROR_CODES.VALIDATION_ERROR, 'Invalid product ID', { status: 400 });
    }
    productId = parsedId;

    const body = await parseJsonBody(request);
    if (body === null) {
      return apiError(ERROR_CODES.VALIDATION_ERROR, 'Malformed JSON body', { status: 400 });
    }

    const result = await updateProduct(productId, body);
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
    logError('products', 'Product update failed', errorMeta(error, { productId }));
    return apiError(ERROR_CODES.INTERNAL_ERROR, t('updateFailed'), { status: 500 });
  }
}
