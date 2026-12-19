import type { NextRequest } from 'next/server';

import { getTranslations } from 'next-intl/server';

import { createProduct, listProducts } from '@/modules/products/catalog';
import { requireAdmin, requireOperationalRole } from '@/lib/auth/guards';
import { verifyCSRFToken, getCSRFTokenFromRequest } from '@/lib/csrf';
import { apiSuccess, apiError, ERROR_CODES } from '@/lib/api-response';
import { checkDemoMutationLimit } from '@/lib/demo-guard';
import { parseJsonBody } from '@/lib/validation';
import { errorMeta, logError } from '@/lib/log-error';

/** GET /api/products — operational product catalog read (staff/admin). */
export async function GET() {
  try {
    const guard = await requireOperationalRole();
    if (!guard.ok) {
      return apiError(
        guard.reason === 'forbidden' ? ERROR_CODES.FORBIDDEN : ERROR_CODES.UNAUTHORIZED,
        guard.reason === 'forbidden' ? 'Forbidden' : 'Authentication required',
        { status: guard.reason === 'forbidden' ? 403 : 401 }
      );
    }

    const products = await listProducts();
    return apiSuccess(products);
  } catch (error) {
    logError('products', 'Product catalog fetch failed', errorMeta(error));
    return apiError(ERROR_CODES.INTERNAL_ERROR, 'Failed to fetch products', { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const t = await getTranslations('Features.dashboard.products');

  try {
    const demoLimited = await checkDemoMutationLimit(request);
    if (demoLimited) return demoLimited;
    // Admin-only mutation
    const guard = await requireAdmin();
    if (!guard.ok) {
      return apiError(
        guard.reason === 'forbidden' ? ERROR_CODES.FORBIDDEN : ERROR_CODES.UNAUTHORIZED,
        guard.reason === 'forbidden' ? 'Forbidden' : 'Authentication required',
        { status: guard.reason === 'forbidden' ? 403 : 401 }
      );
    }

    // CSRF verification for non-GET requests
    const csrfToken = await getCSRFTokenFromRequest(request);
    if (!csrfToken || !(await verifyCSRFToken(csrfToken))) {
      return apiError(ERROR_CODES.CSRF_INVALID, 'Invalid CSRF token', { status: 403 });
    }

    const body = await parseJsonBody(request);
    if (body === null) {
      return apiError(ERROR_CODES.VALIDATION_ERROR, 'Malformed JSON body', { status: 400 });
    }

    const result = await createProduct(body);
    if (!result.ok) {
      if (result.error.code === 'invalid_ingredients') {
        return apiError(ERROR_CODES.VALIDATION_ERROR, t('invalidIngredients'), { status: 400 });
      }
      return apiError(ERROR_CODES.VALIDATION_ERROR, result.error.message, { status: 400 });
    }

    return apiSuccess({ product: result.product }, { status: 201 });
  } catch (error) {
    logError('products', 'Product creation failed', errorMeta(error));
    return apiError(ERROR_CODES.INTERNAL_ERROR, t('createFailed'), { status: 500 });
  }
}
