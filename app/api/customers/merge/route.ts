import type { NextRequest } from 'next/server';

import { z } from 'zod';

import { apiError, apiSuccess, ERROR_CODES } from '@/lib/api-response';
import { authorizeMutation, authorizeRole, parseJsonRequest, routeError } from '@/lib/api-route';
import {
  CustomerMergeSelfError,
  mergeCustomers,
  previewCustomerMerge,
} from '@/modules/customers/customers';

const mergeIdsSchema = z.object({
  winnerId: z.uuid('Invalid winner ID'),
  loserId: z.uuid('Invalid loser ID'),
});

function mapMergeError(error: unknown) {
  if (error instanceof CustomerMergeSelfError) {
    return apiError(ERROR_CODES.VALIDATION_ERROR, error.message, { status: 400 });
  }
  return null;
}

/**
 * GET /api/customers/merge?winnerId=&loserId= — previews a duplicate merge:
 * orders moving and empty contact fields that get filled from the loser.
 */
export async function GET(request: NextRequest) {
  try {
    const auth = await authorizeRole('admin');
    if (!auth.ok) return auth.response;

    const { winnerId, loserId } = mergeIdsSchema.parse(
      Object.fromEntries(request.nextUrl.searchParams)
    );
    const preview = await previewCustomerMerge(winnerId, loserId);
    if (!preview) {
      return apiError(ERROR_CODES.NOT_FOUND, 'Customer not found', { status: 404 });
    }

    return apiSuccess(preview);
  } catch (error) {
    return routeError(error, {
      scope: 'customers',
      logMessage: 'Merge preview failed',
      fallbackMessage: 'Failed to preview merge',
      map: mapMergeError,
    });
  }
}

/**
 * POST /api/customers/merge — merges a duplicate customer (loser) into the
 * surviving contact (winner): orders repointed, empty contact fields filled,
 * loser soft-deleted. ADMIN only.
 */
export async function POST(request: NextRequest) {
  try {
    const auth = await authorizeMutation(request, { role: 'admin' });
    if (!auth.ok) return auth.response;

    const parsed = await parseJsonRequest(request, mergeIdsSchema);
    if (!parsed.ok) return parsed.response;

    const merged = await mergeCustomers(parsed.data);
    if (!merged) {
      return apiError(ERROR_CODES.NOT_FOUND, 'Customer not found', { status: 404 });
    }

    return apiSuccess({ merged });
  } catch (error) {
    return routeError(error, {
      scope: 'customers',
      logMessage: 'Customer merge failed',
      fallbackMessage: 'Failed to merge customers',
      map: mapMergeError,
    });
  }
}
