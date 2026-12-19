import type { NextRequest } from 'next/server';

import { z } from 'zod';
import { sql } from 'drizzle-orm';

import { db } from '@/db/drizzle';
import { users, passwordResetTokens } from '@/db/schema';
import { hashPassword } from '@/lib/auth/password';
import { apiSuccess, apiError, ERROR_CODES } from '@/lib/api-response';
import { checkDemoMutationLimit } from '@/lib/demo-guard';
import { errorMessage, logError } from '@/lib/log-error';

const resetPasswordSchema = z
  .object({
    token: z.string().min(1, 'Token is required'),
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters')
      .max(100, 'Password must be less than 100 characters')
      .regex(
        /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/,
        'Password must contain at least one lowercase letter, one uppercase letter, and one number'
      ),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords don't match",
    path: ['confirmPassword'],
  });

export async function POST(request: NextRequest) {
  try {
    const demoLimited = await checkDemoMutationLimit(request);
    if (demoLimited) return demoLimited;

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return apiError(ERROR_CODES.VALIDATION_ERROR, 'Malformed JSON body', { status: 400 });
    }

    const { token, password } = resetPasswordSchema.parse(body);

    // Hash before the statement so the token row lock is held only for the
    // atomic consume-and-update below.
    const passwordHash = await hashPassword(password);
    // Bind an explicit UTC timestamp string (Drizzle's timestamp encoder uses
    // toISOString) instead of a raw Date or DB `now()`: raw Dates sent through
    // the driver keep the server-local offset, which timestamp-without-tz
    // columns ignore, shifting validity/updated_at outside UTC.
    const nowIso = new Date().toISOString();

    // Single data-modifying CTE: the valid token is deleted and the user
    // password updated from its RETURNING user_id in one statement, so
    // concurrent reuse of the same token can only ever consume it once
    // (neon-http has no interactive transactions).
    const result = await db.execute(sql`
      WITH consumed AS (
        DELETE FROM ${passwordResetTokens}
        WHERE ${passwordResetTokens.token} = ${token}
          AND ${passwordResetTokens.expiresAt} > ${nowIso}::timestamp
        RETURNING user_id
      )
      UPDATE ${users}
      SET password_hash = ${passwordHash}, updated_at = ${nowIso}::timestamp
      WHERE ${users.id} IN (SELECT user_id FROM consumed)
      RETURNING id
    `);

    if (result.rows.length === 0) {
      return apiError(ERROR_CODES.VALIDATION_ERROR, 'Invalid or expired token', { status: 400 });
    }

    return apiSuccess({
      message: 'Password has been reset successfully.',
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      const firstError = error.issues[0];
      return apiError(ERROR_CODES.VALIDATION_ERROR, firstError.message, { status: 400 });
    }

    logError('auth', 'Password reset failed', { cause: errorMessage(error) });
    return apiError(ERROR_CODES.INTERNAL_ERROR, 'Internal server error', { status: 500 });
  }
}
