import type { NextRequest } from 'next/server';

import { z } from 'zod';

import { apiSuccess, apiError, ERROR_CODES } from '@/lib/api-response';
import { authorizeMutation, routeError } from '@/lib/api-route';
import { createStaffSetupLink } from '@/modules/staff/setup';
import { findStaffAccount } from '@/modules/staff/staff';

/** POST /api/staff/[id]/reset-link — creates a setup/reset link for a staff account. */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const auth = await authorizeMutation(request, { role: 'admin' });
    if (!auth.ok) return auth.response;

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
    return routeError(error, {
      scope: 'staff',
      logMessage: 'Staff setup link creation failed',
      fallbackMessage: 'Failed to create setup link',
    });
  }
}
