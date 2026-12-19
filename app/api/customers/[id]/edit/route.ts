import type { NextRequest } from 'next/server';

import { z } from 'zod';

import { apiError, apiSuccess, ERROR_CODES } from '@/lib/api-response';
import { requireAdmin } from '@/lib/auth/guards';
import { getCSRFTokenFromRequest, verifyCSRFToken } from '@/lib/csrf';
import { checkDemoMutationLimit } from '@/lib/demo-guard';
import { errorMessage, logError } from '@/lib/log-error';
import { parseJsonBody } from '@/lib/validation';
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
    const demoLimited = await checkDemoMutationLimit(request);
    if (demoLimited) return demoLimited;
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

    const { id } = await params;
    const customerId = z.uuid('Invalid customer ID').parse(id);

    const body = await parseJsonBody(request);
    if (body === null) {
      return apiError(ERROR_CODES.VALIDATION_ERROR, 'Malformed JSON body', { status: 400 });
    }
    const input = editCustomerSchema.parse(body);

    const updated = await updateCustomer(customerId, input);
    if (!updated) {
      return apiError(ERROR_CODES.NOT_FOUND, 'Customer not found', { status: 404 });
    }

    return apiSuccess({ customer: updated });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return apiError(ERROR_CODES.VALIDATION_ERROR, error.issues[0].message, { status: 400 });
    }
    if (error instanceof DuplicateCustomerPhoneError) {
      return duplicateCustomerError(error.existing);
    }
    logError('customers', 'Customer update failed', { cause: errorMessage(error) });
    return apiError(ERROR_CODES.INTERNAL_ERROR, 'Failed to update customer', { status: 500 });
  }
}
