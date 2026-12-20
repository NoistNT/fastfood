import type { NextRequest } from 'next/server';

import { z } from 'zod';

import { apiSuccess, apiError, ERROR_CODES } from '@/lib/api-response';
import { authorizeMutation, parseSchema, readJsonBody, routeError } from '@/lib/api-route';
import { createStaffSetupLink } from '@/lib/auth/reset-tokens';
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
    const auth = await authorizeMutation(request, { role: 'admin' });
    if (!auth.ok) return auth.response;

    const raw = await readJsonBody(request);
    if (!raw.ok) return raw.response;
    const parsed = parseSchema(createStaffSchema, raw.body);
    if (!parsed.ok) return parsed.response;

    const staff = await createStaff(parsed.data);
    const link = await createStaffSetupLink(staff.id, { sendEmail: true });

    return apiSuccess(
      {
        staff,
        setupUrl: link.ok ? link.url : null,
        emailSent: link.ok ? link.emailSent : false,
      },
      { status: 201 }
    );
  } catch (error) {
    return routeError(error, {
      scope: 'staff',
      logMessage: 'Staff creation failed',
      fallbackMessage: 'Failed to create staff account',
      map: (err) => {
        if (err instanceof DuplicateStaffEmailError || err instanceof StaffRoleNotFoundError) {
          return apiError(ERROR_CODES.VALIDATION_ERROR, err.message, { status: 400 });
        }
        return null;
      },
    });
  }
}
