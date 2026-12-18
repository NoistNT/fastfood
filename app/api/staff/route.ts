import type { NextRequest } from 'next/server';

import { z } from 'zod';

import { apiError, apiSuccess, ERROR_CODES } from '@/lib/api-response';
import { requireAdmin } from '@/lib/auth/guards';
import { getCSRFTokenFromRequest, verifyCSRFToken } from '@/lib/csrf';
import { checkDemoMutationLimit } from '@/lib/demo-guard';
import { errorMessage, logError } from '@/lib/log-error';
import { createStaffSetupLink } from '@/modules/staff/setup';
import {
  createStaff,
  DuplicateStaffEmailError,
  StaffRoleNotFoundError,
} from '@/modules/staff/staff';

const createStaffSchema = z.object({
  name: z.string().trim().min(1).max(120),
  email: z.email().max(120),
  roleName: z.enum(['admin', 'staff', 'delivery']),
});

/** POST /api/staff — adds a staff account and returns its setup link. ADMIN only. */
export async function POST(request: NextRequest) {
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

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return apiError(ERROR_CODES.VALIDATION_ERROR, 'Malformed JSON body', { status: 400 });
    }
    const input = createStaffSchema.parse(body);
    const staff = await createStaff(input);
    const link = await createStaffSetupLink(staff.id, { sendEmail: true });

    return apiSuccess(
      { staff, setupUrl: link?.url ?? null, emailSent: link?.emailSent ?? false },
      { status: 201 }
    );
  } catch (error) {
    if (error instanceof z.ZodError) {
      return apiError(ERROR_CODES.VALIDATION_ERROR, error.issues[0].message, { status: 400 });
    }
    if (error instanceof DuplicateStaffEmailError) {
      return apiError(ERROR_CODES.VALIDATION_ERROR, error.message, { status: 400 });
    }
    if (error instanceof StaffRoleNotFoundError) {
      return apiError(ERROR_CODES.VALIDATION_ERROR, error.message, { status: 400 });
    }
    logError('staff', 'Staff creation failed', { cause: errorMessage(error) });
    return apiError(ERROR_CODES.INTERNAL_ERROR, 'Failed to create staff account', { status: 500 });
  }
}
