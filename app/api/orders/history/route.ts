import type { NextRequest } from 'next/server';

import { apiSuccess, apiError, ERROR_CODES } from '@/lib/api-response';
import { authorizeRole, readJsonBody, routeError } from '@/lib/api-route';
import { findOrderHistory, parseOrderHistoryParams } from '@/modules/orders/history';

/**
 * POST /api/orders/history — admin order history read endpoint.
 * Uses POST so free-text searches (names, phones, notes) never land in URLs
 * or access logs while keeping filtering and pagination server-side.
 */
export async function POST(request: NextRequest) {
  try {
    const auth = await authorizeRole('admin');
    if (!auth.ok) return auth.response;

    const raw = await readJsonBody(request, { allowNull: true });
    if (!raw.ok) return raw.response;

    if (typeof raw.body !== 'object' || raw.body === null || Array.isArray(raw.body)) {
      return apiError(ERROR_CODES.VALIDATION_ERROR, 'Invalid history filters', { status: 400 });
    }

    const record = raw.body as Record<string, unknown>;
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
    return routeError(error, {
      scope: 'orders',
      logMessage: 'Order history query failed',
      fallbackMessage: 'Failed to load order history',
    });
  }
}
