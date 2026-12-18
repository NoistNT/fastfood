import type { NextRequest } from 'next/server';

import { apiError, apiSuccess, ERROR_CODES } from '@/lib/api-response';
import { requireAdmin } from '@/lib/auth/guards';
import { errorMessage, logError } from '@/lib/log-error';
import { findOrderHistory, parseOrderHistoryParams } from '@/modules/orders/history';

/**
 * POST /api/orders/history — admin order history read endpoint.
 * Uses POST so free-text searches (names, phones, notes) never land in URLs
 * or access logs while keeping filtering and pagination server-side.
 */
export async function POST(request: NextRequest) {
  try {
    const guard = await requireAdmin();
    if (!guard.ok) {
      return apiError(
        guard.reason === 'forbidden' ? ERROR_CODES.FORBIDDEN : ERROR_CODES.UNAUTHORIZED,
        guard.reason === 'forbidden' ? 'Forbidden' : 'Authentication required',
        { status: guard.reason === 'forbidden' ? 403 : 401 }
      );
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return apiError(ERROR_CODES.VALIDATION_ERROR, 'Malformed JSON body', { status: 400 });
    }
    if (typeof body !== 'object' || body === null || Array.isArray(body)) {
      return apiError(ERROR_CODES.VALIDATION_ERROR, 'Invalid history filters', { status: 400 });
    }

    const record = body as Record<string, unknown>;
    const filters = parseOrderHistoryParams({
      q: typeof record.q === 'string' ? record.q : undefined,
      status: typeof record.status === 'string' ? record.status : undefined,
      source: typeof record.source === 'string' ? record.source : undefined,
      paymentStatus: typeof record.paymentStatus === 'string' ? record.paymentStatus : undefined,
      driverId: typeof record.driverId === 'string' ? record.driverId : undefined,
      from: typeof record.from === 'string' ? record.from : undefined,
      to: typeof record.to === 'string' ? record.to : undefined,
      page:
        typeof record.page === 'string' || typeof record.page === 'number'
          ? record.page
          : undefined,
    });
    const result = await findOrderHistory(filters);
    return apiSuccess(result);
  } catch (error) {
    logError('orders', 'Order history query failed', { cause: errorMessage(error) });
    return apiError(ERROR_CODES.INTERNAL_ERROR, 'Failed to load order history', { status: 500 });
  }
}
