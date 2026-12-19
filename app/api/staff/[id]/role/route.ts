import type { NextRequest } from 'next/server';

import { z } from 'zod';

import { apiError, apiSuccess, ERROR_CODES } from '@/lib/api-response';
import { requireAdmin } from '@/lib/auth/guards';
import { getCSRFTokenFromRequest, verifyCSRFToken } from '@/lib/csrf';
import { checkDemoMutationLimit } from '@/lib/demo-guard';
import { errorMessage, logError } from '@/lib/log-error';
import { parseJsonBody } from '@/lib/validation';
import { findStaffAccount, replaceStaffRole, StaffRoleNotFoundError } from '@/modules/staff/staff';

const roleSchema = z.object({ roleName: z.enum(['admin', 'staff', 'delivery']) });

/** POST /api/staff/[id]/role — changes a staff role with self/last-admin guards. */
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
    const { roleName } = roleSchema.parse(body);

    const target = await findStaffAccount(staffId);
    if (!target) {
      return apiError(ERROR_CODES.NOT_FOUND, 'Staff account not found', { status: 404 });
    }

    const result = await replaceStaffRole({ staffId, roleName, actorId: guard.user.id });
    if (!result.ok) {
      if (result.reason === 'not_found') {
        return apiError(ERROR_CODES.NOT_FOUND, 'Staff account not found', { status: 404 });
      }
      if (result.reason === 'self_demotion') {
        return apiError(ERROR_CODES.VALIDATION_ERROR, 'You cannot demote your own admin account', {
          status: 400,
        });
      }
      return apiError(ERROR_CODES.VALIDATION_ERROR, 'At least one active admin is required', {
        status: 400,
      });
    }

    return apiSuccess({ staff: { ...target, role: roleName } });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return apiError(ERROR_CODES.VALIDATION_ERROR, error.issues[0].message, { status: 400 });
    }
    if (error instanceof StaffRoleNotFoundError) {
      return apiError(ERROR_CODES.VALIDATION_ERROR, error.message, { status: 400 });
    }
    logError('staff', 'Staff role update failed', { cause: errorMessage(error) });
    return apiError(ERROR_CODES.INTERNAL_ERROR, 'Failed to update staff role', { status: 500 });
  }
}
