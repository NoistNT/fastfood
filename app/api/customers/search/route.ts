import type { NextRequest } from 'next/server';

import { ZodError } from 'zod';
import { z } from 'zod';

import { apiError, apiSuccess, ERROR_CODES } from '@/lib/api-response';
import { requireOperationalRole } from '@/lib/auth/guards';
import { errorMessage, logError } from '@/lib/log-error';
import { parseJsonBody } from '@/lib/validation';
import { searchCustomers } from '@/modules/customers/customers';

export const searchQuerySchema = z.object({
  query: z.string().trim().min(2).max(120),
});

/**
 * POST /api/customers/search — operational-role lookup for the intake
 * customer picker. Uses POST JSON so free-text search terms (names, phones)
 * never land in URLs or access logs. Returns name/phone/address/notes for
 * display and selection; notes are not part of the search predicate.
 */
export async function POST(request: NextRequest) {
  try {
    const guard = await requireOperationalRole();
    if (!guard.ok) {
      return apiError(
        guard.reason === 'forbidden' ? ERROR_CODES.FORBIDDEN : ERROR_CODES.UNAUTHORIZED,
        guard.reason === 'forbidden' ? 'Forbidden' : 'Authentication required',
        { status: guard.reason === 'forbidden' ? 403 : 401 }
      );
    }

    const body = await parseJsonBody(request);
    if (body === null) {
      return apiError(ERROR_CODES.VALIDATION_ERROR, 'Malformed JSON body', { status: 400 });
    }
    const { query } = searchQuerySchema.parse(body);
    const customers = await searchCustomers(query);

    return apiSuccess({ customers });
  } catch (error) {
    if (error instanceof ZodError) {
      return apiError(ERROR_CODES.VALIDATION_ERROR, error.issues[0].message, { status: 400 });
    }
    logError('customers', 'Customer search failed', { cause: errorMessage(error) });
    return apiError(ERROR_CODES.INTERNAL_ERROR, 'Failed to search customers', { status: 500 });
  }
}
