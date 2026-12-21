import type { NextRequest } from 'next/server';

import { apiError, apiSuccess, ERROR_CODES } from '@/lib/api-response';
import { authorizeMutation, parseJsonRequest, parseUuidParam, routeError } from '@/lib/api-route';
import { updateCustomer } from '@/modules/customers/customers';
import {
  editCustomerSchema,
  mapCustomerAddressError,
  mapDuplicateCustomerPhoneError,
} from '@/modules/customers/validation';

/**
 * POST /api/customers/[id]/edit — updates a customer contact and reconciles
 * saved addresses (add/edit/remove/set usual). Duplicate phone numbers are
 * rejected with the conflicting customer so the UI can offer it. ADMIN only.
 */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const auth = await authorizeMutation(request, { role: 'admin' });
    if (!auth.ok) return auth.response;

    const { id } = await params;
    const customerId = parseUuidParam(id, 'Invalid customer ID');

    const parsed = await parseJsonRequest(request, editCustomerSchema);
    if (!parsed.ok) return parsed.response;

    const updated = await updateCustomer(customerId, parsed.data);
    if (!updated) {
      return apiError(ERROR_CODES.NOT_FOUND, 'Customer not found', { status: 404 });
    }

    return apiSuccess({ customer: updated });
  } catch (error) {
    return routeError(error, {
      scope: 'customers',
      logMessage: 'Customer update failed',
      fallbackMessage: 'Failed to update customer',
      map: (err) => mapDuplicateCustomerPhoneError(err) ?? mapCustomerAddressError(err),
    });
  }
}
