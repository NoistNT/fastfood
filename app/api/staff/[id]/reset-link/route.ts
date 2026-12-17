import type { NextRequest } from 'next/server';

import { z } from 'zod';

import { apiError, apiSuccess, ERROR_CODES } from '@/lib/api-response';
import { requireAdmin } from '@/lib/auth/guards';
import { getCSRFTokenFromRequest, verifyCSRFToken } from '@/lib/csrf';
import { errorMessage, logError } from '@/lib/log-error';
import { createStaffSetupLink } from '@/modules/staff/setup';
import { findStaffAccount } from '@/modules/staff/staff';
import { checkDemoMutationLimit } from '@/lib/demo-guard';

/** POST /api/staff/[id]/reset-link — creates a setup/reset link for a staff account. */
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

    const target = await findStaffAccount(staffId);
    if (!target) {
      return apiError(ERROR_CODES.NOT_FOUND, 'Staff account not found', { status: 404 });
    }
    if (!target.active) {
      return apiError(ERROR_CODES.VALIDATION_ERROR, 'Staff account is inactive', { status: 400 });
    }

    const link = await createStaffSetupLink(staffId, { sendEmail: true });
    if (!link) {
      return apiError(ERROR_CODES.NOT_FOUND, 'Staff account not found', { status: 404 });
    }

    return apiSuccess({ url: link.url, emailSent: link.emailSent });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return apiError(ERROR_CODES.VALIDATION_ERROR, error.issues[0].message, { status: 400 });
    }
    logError('staff', 'Staff setup link creation failed', { cause: errorMessage(error) });
    return apiError(ERROR_CODES.INTERNAL_ERROR, 'Failed to create setup link', { status: 500 });
  }
}
