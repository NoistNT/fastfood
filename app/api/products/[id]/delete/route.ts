import type { NextRequest } from 'next/server';

import { getTranslations } from 'next-intl/server';
import { eq } from 'drizzle-orm';

import { db } from '@/db/drizzle';
import { products } from '@/db/schema';
import { requireAdmin } from '@/lib/auth/guards';
import { verifyCSRFToken, getCSRFTokenFromRequest } from '@/lib/csrf';
import { apiSuccess, apiError, ERROR_CODES } from '@/lib/api-response';
import { checkDemoMutationLimit } from '@/lib/demo-guard';
import { parsePositiveIntId } from '@/lib/validation';
import { errorMessage, logError } from '@/lib/log-error';

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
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

    // Soft delete by setting unavailable
    const updated = await db
      .update(products)
      .set({ available: false })
      .where(eq(products.id, productId))
      .returning({ id: products.id });
    if (updated.length === 0) {
      return apiError(ERROR_CODES.NOT_FOUND, 'Product not found', { status: 404 });
    }

    return apiSuccess({});
  } catch (error) {
    logError('products', 'Product archive failed', {
      productId,
      cause: errorMessage(error),
    });
    return apiError(ERROR_CODES.INTERNAL_ERROR, t('deleteFailed'), { status: 500 });
  }
}
