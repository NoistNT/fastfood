import type { NextRequest } from 'next/server';

import { z } from 'zod';

import { apiError, apiSuccess, ERROR_CODES } from '@/lib/api-response';
import { requireAdmin } from '@/lib/auth/guards';
import { getCSRFTokenFromRequest, verifyCSRFToken } from '@/lib/csrf';
import { errorMessage, logError } from '@/lib/log-error';
import { parseJsonBody } from '@/lib/validation';
import { findStaffAccount, setStaffActive } from '@/modules/staff/staff';
import { checkDemoMutationLimit } from '@/lib/demo-guard';

const statusSchema = z.object({ active: z.boolean() });

/** POST /api/staff/[id]/status — deactivates/reactivates staff (never deletes). */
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
    const staffId = z.uuid('Invalid staff ID').parse(id);

    const body = await parseJsonBody(request);
    if (body === null) {
      return apiError(ERROR_CODES.VALIDATION_ERROR, 'Malformed JSON body', { status: 400 });
    }
    const { active } = statusSchema.parse(body);

    const target = await findStaffAccount(staffId);
    if (!target) {
      return apiError(ERROR_CODES.NOT_FOUND, 'Staff account not found', { status: 404 });
    }

    const result = await setStaffActive({ staffId, active, actorId: guard.user.id });
    if (!result.ok) {
      if (result.reason === 'not_found') {
        return apiError(ERROR_CODES.NOT_FOUND, 'Staff account not found', { status: 404 });
      }
      if (result.reason === 'self_deactivation') {
        return apiError(ERROR_CODES.VALIDATION_ERROR, 'You cannot deactivate your own account', {
          status: 400,
        });
      }
      return apiError(ERROR_CODES.VALIDATION_ERROR, 'At least one active admin is required', {
        status: 400,
      });
    }

    return apiSuccess({ staff: { ...target, active } });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return apiError(ERROR_CODES.VALIDATION_ERROR, error.issues[0].message, { status: 400 });
    }
    logError('staff', 'Staff status update failed', { cause: errorMessage(error) });
    return apiError(ERROR_CODES.INTERNAL_ERROR, 'Failed to update staff status', { status: 500 });
  }
}
