import type { NextRequest } from 'next/server';

import { z } from 'zod';

import { apiError, apiSuccess, ERROR_CODES } from '@/lib/api-response';
import { authorizeMutation, parseJsonRequest, parseUuidParam, routeError } from '@/lib/api-route';
import { DuplicateCustomerPhoneError, updateCustomer } from '@/modules/customers/customers';
import {
  duplicateCustomerError,
  optionalCustomerPhone,
  optionalCustomerText,
} from '@/modules/customers/validation';

const editCustomerSchema = z
  .object({
    name: z.string().trim().min(1).max(120).optional(),
    // Explicit blanks clear optional fields (null); absent keys skip them.
    phoneNumber: optionalCustomerPhone,
    address: optionalCustomerText,
    notes: optionalCustomerText,
  })
  .refine(
    (value) =>
      value.name !== undefined ||
      value.phoneNumber !== undefined ||
      value.address !== undefined ||
      value.notes !== undefined,
    { message: 'At least one field is required' }
  );

/**
 * POST /api/customers/[id]/edit — updates a customer contact. Duplicate phone
 * numbers are rejected with the conflicting customer so the UI can offer it.
 * ADMIN only.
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
      map: (err) =>
        err instanceof DuplicateCustomerPhoneError ? duplicateCustomerError(err.existing) : null,
    });
  }
}
