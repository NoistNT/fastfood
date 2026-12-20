import type { NextRequest } from 'next/server';

import { z } from 'zod';

import { apiSuccess } from '@/lib/api-response';
import { authorizeRole, parseJsonRequest, routeError } from '@/lib/api-route';
import { searchCustomers } from '@/modules/customers/customers';
import { INTAKE_LIMITS } from '@/modules/orders/intake-contract';

export const searchQuerySchema = z.object({
  query: z.string().trim().min(2).max(INTAKE_LIMITS.customerName),
});

/**
 * POST /api/customers/search — operational-role lookup for the intake
 * customer picker. Uses POST JSON so free-text search terms (names, phones)
 * never land in URLs or access logs. Returns name/phone/address/notes for
 * display and selection; notes are not part of the search predicate.
 */
export async function POST(request: NextRequest) {
  try {
    const auth = await authorizeRole('operational');
    if (!auth.ok) return auth.response;

    const parsed = await parseJsonRequest(request, searchQuerySchema);
    if (!parsed.ok) return parsed.response;
    const customers = await searchCustomers(parsed.data.query);

    return apiSuccess({ customers });
  } catch (error) {
    return routeError(error, {
      scope: 'customers',
      logMessage: 'Customer search failed',
      fallbackMessage: 'Failed to search customers',
    });
  }
}
