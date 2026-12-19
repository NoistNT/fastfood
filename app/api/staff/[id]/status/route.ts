import type { NextRequest } from 'next/server';

import { z } from 'zod';

import { apiSuccess, apiError, ERROR_CODES } from '@/lib/api-response';
import { authorizeMutation, parseJsonRequest, parseUuidParam, routeError } from '@/lib/api-route';
import { findStaffAccount, setStaffActive } from '@/modules/staff/staff';

const statusSchema = z.object({ active: z.boolean() });

/** POST /api/staff/[id]/status — deactivates/reactivates staff (never deletes). */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const auth = await authorizeMutation(request, { role: 'admin' });
    if (!auth.ok) return auth.response;

    const { id } = await params;
    const staffId = parseUuidParam(id, 'Invalid staff ID');

    const parsed = await parseJsonRequest(request, statusSchema);
    if (!parsed.ok) return parsed.response;
    const { active } = parsed.data;

    const target = await findStaffAccount(staffId);
    if (!target) {
      return apiError(ERROR_CODES.NOT_FOUND, 'Staff account not found', { status: 404 });
    }

    const result = await setStaffActive({ staffId, active, actorId: auth.user.id });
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
    return routeError(error, {
      scope: 'staff',
      logMessage: 'Staff status update failed',
      fallbackMessage: 'Failed to update staff status',
    });
  }
}
