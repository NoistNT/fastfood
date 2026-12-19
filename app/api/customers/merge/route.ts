import type { NextRequest } from 'next/server';

import { z } from 'zod';

import { apiError, apiSuccess, ERROR_CODES } from '@/lib/api-response';
import { requireAdmin } from '@/lib/auth/guards';
import { getCSRFTokenFromRequest, verifyCSRFToken } from '@/lib/csrf';
import { checkDemoMutationLimit } from '@/lib/demo-guard';
import { errorMeta, logError } from '@/lib/log-error';
import { parseJsonBody } from '@/lib/validation';
import {
  CustomerMergeSelfError,
  mergeCustomers,
  previewCustomerMerge,
} from '@/modules/customers/customers';

const mergeIdsSchema = z.object({
  winnerId: z.uuid('Invalid winner ID'),
  loserId: z.uuid('Invalid loser ID'),
});

function checkAdminGuard(guard: { ok: boolean; reason?: string }) {
  if (guard.ok) return null;
  return {
    reason: guard.reason === 'forbidden' ? ERROR_CODES.FORBIDDEN : ERROR_CODES.UNAUTHORIZED,
    message: guard.reason === 'forbidden' ? 'Forbidden' : 'Authentication required',
    status: guard.reason === 'forbidden' ? 403 : 401,
  } as const;
}

async function checkCsrf(request: Request) {
  const csrfToken = await getCSRFTokenFromRequest(request);
  if (!csrfToken || !(await verifyCSRFToken(csrfToken))) {
    return apiError(ERROR_CODES.CSRF_INVALID, 'Invalid CSRF token', { status: 403 });
  }
  return null;
}

/**
 * GET /api/customers/merge?winnerId=&loserId= — previews a duplicate merge:
 * orders moving and empty contact fields that get filled from the loser.
 */
export async function GET(request: NextRequest) {
  try {
    const guard = await requireAdmin();
    const denied = checkAdminGuard(guard);
    if (denied) {
      return apiError(denied.reason, denied.message, { status: denied.status });
    }

    const { winnerId, loserId } = mergeIdsSchema.parse(
      Object.fromEntries(request.nextUrl.searchParams)
    );
    const preview = await previewCustomerMerge(winnerId, loserId);
    if (!preview) {
      return apiError(ERROR_CODES.NOT_FOUND, 'Customer not found', { status: 404 });
    }

    return apiSuccess(preview);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return apiError(ERROR_CODES.VALIDATION_ERROR, error.issues[0].message, { status: 400 });
    }
    if (error instanceof CustomerMergeSelfError) {
      return apiError(ERROR_CODES.VALIDATION_ERROR, error.message, { status: 400 });
    }
    logError('customers', 'Merge preview failed', errorMeta(error));
    return apiError(ERROR_CODES.INTERNAL_ERROR, 'Failed to preview merge', { status: 500 });
  }
}

/**
 * POST /api/customers/merge — merges a duplicate customer (loser) into the
 * surviving contact (winner): orders repointed, empty contact fields filled,
 * loser soft-deleted. ADMIN only.
 */
export async function POST(request: NextRequest) {
  try {
    const demoLimited = await checkDemoMutationLimit(request);
    if (demoLimited) return demoLimited;
    const guard = await requireAdmin();
    const denied = checkAdminGuard(guard);
    if (denied) {
      return apiError(denied.reason, denied.message, { status: denied.status });
    }

    const csrfFailed = await checkCsrf(request);
    if (csrfFailed) return csrfFailed;

    const body = await parseJsonBody(request);
    if (body === null) {
      return apiError(ERROR_CODES.VALIDATION_ERROR, 'Malformed JSON body', { status: 400 });
    }
    const { winnerId, loserId } = mergeIdsSchema.parse(body);

    const merged = await mergeCustomers({ winnerId, loserId });
    if (!merged) {
      return apiError(ERROR_CODES.NOT_FOUND, 'Customer not found', { status: 404 });
    }

    return apiSuccess({ merged });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return apiError(ERROR_CODES.VALIDATION_ERROR, error.issues[0].message, { status: 400 });
    }
    if (error instanceof CustomerMergeSelfError) {
      return apiError(ERROR_CODES.VALIDATION_ERROR, error.message, { status: 400 });
    }
    logError('customers', 'Customer merge failed', errorMeta(error));
    return apiError(ERROR_CODES.INTERNAL_ERROR, 'Failed to merge customers', { status: 500 });
  }
}
