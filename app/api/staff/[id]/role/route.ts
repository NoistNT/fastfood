import type { NextRequest } from 'next/server';

import { z } from 'zod';

import { apiSuccess, apiError, ERROR_CODES } from '@/lib/api-response';
import { authorizeMutation, parseJsonRequest, parseUuidParam, routeError } from '@/lib/api-route';
import { findStaffAccount, replaceStaffRole, StaffRoleNotFoundError } from '@/modules/staff/staff';

const roleSchema = z.object({ roleName: z.enum(['admin', 'staff', 'delivery']) });

/** POST /api/staff/[id]/role — changes a staff role with self/last-admin guards. */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const auth = await authorizeMutation(request, { role: 'admin' });
    if (!auth.ok) return auth.response;

    const { id } = await params;
    const staffId = parseUuidParam(id, 'Invalid staff ID');

    const parsed = await parseJsonRequest(request, roleSchema);
    if (!parsed.ok) return parsed.response;
    const { roleName } = parsed.data;

    const target = await findStaffAccount(staffId);
    if (!target) {
      return apiError(ERROR_CODES.NOT_FOUND, 'Staff account not found', { status: 404 });
    }

    const result = await replaceStaffRole({ staffId, roleName, actorId: auth.user.id });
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
    return routeError(error, {
      scope: 'staff',
      logMessage: 'Staff role update failed',
      fallbackMessage: 'Failed to update staff role',
      map: (err) =>
        err instanceof StaffRoleNotFoundError
          ? apiError(ERROR_CODES.VALIDATION_ERROR, err.message, { status: 400 })
          : null,
    });
  }
}
