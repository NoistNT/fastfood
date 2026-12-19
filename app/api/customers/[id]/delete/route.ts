import type { NextRequest } from 'next/server';

import { apiError, apiSuccess, ERROR_CODES } from '@/lib/api-response';
import { authorizeMutation, parseUuidParam, routeError } from '@/lib/api-route';
import { archiveCustomer } from '@/modules/customers/customers';

/** POST /api/customers/[id]/delete — soft-deletes a customer contact. ADMIN only. */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const auth = await authorizeMutation(request, { role: 'admin' });
    if (!auth.ok) return auth.response;

    const { id } = await params;
    const customerId = parseUuidParam(id, 'Invalid customer ID');

    const archived = await archiveCustomer(customerId);
    if (!archived) {
      return apiError(ERROR_CODES.NOT_FOUND, 'Customer not found', { status: 404 });
    }

    return apiSuccess({});
  } catch (error) {
    return routeError(error, {
      scope: 'customers',
      logMessage: 'Customer deletion failed',
      fallbackMessage: 'Failed to delete customer',
    });
  }
}
