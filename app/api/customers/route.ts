import { z } from 'zod';

import { apiError, apiSuccess, ERROR_CODES } from '@/lib/api-response';
import { requireAdmin } from '@/lib/auth/guards';
import { getCSRFTokenFromRequest, verifyCSRFToken } from '@/lib/csrf';
import { checkDemoMutationLimit } from '@/lib/demo-guard';
import { errorMessage, logError } from '@/lib/log-error';
import { createCustomer, DuplicateCustomerPhoneError } from '@/modules/customers/customers';
import {
  duplicateCustomerError,
  optionalCustomerPhone,
  optionalCustomerText,
  parseJsonBody,
} from '@/modules/customers/validation';

const createCustomerSchema = z.object({
  name: z.string().trim().min(1).max(120),
  phoneNumber: optionalCustomerPhone,
  address: optionalCustomerText,
  notes: optionalCustomerText,
});

/**
 * POST /api/customers — adds a customer contact to the directory. A phone
 * number that already belongs to a live customer is rejected with that
 * customer attached so the UI can offer to open/edit it (never merged silently).
 * ADMIN only.
 */
export async function POST(request: Request) {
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

    const body = await parseJsonBody(request);
    if (body === null) {
      return apiError(ERROR_CODES.VALIDATION_ERROR, 'Malformed JSON body', { status: 400 });
    }
    const input = createCustomerSchema.parse(body);
    const customer = await createCustomer(input);

    return apiSuccess({ customer }, { status: 201 });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return apiError(ERROR_CODES.VALIDATION_ERROR, error.issues[0].message, { status: 400 });
    }
    if (error instanceof DuplicateCustomerPhoneError) {
      return duplicateCustomerError(error.existing);
    }
    logError('customers', 'Customer creation failed', { cause: errorMessage(error) });
    return apiError(ERROR_CODES.INTERNAL_ERROR, 'Failed to create customer', { status: 500 });
  }
}
