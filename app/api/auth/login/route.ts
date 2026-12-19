import type { NextRequest } from 'next/server';
import type { UserWithRoles } from '@/types/auth';

import { z } from 'zod';
import { and, eq, isNull, sql } from 'drizzle-orm';

import {
  authIpRateLimit,
  authRateLimit,
  createUserRateLimiter,
  loginUserRateLimitMax,
} from '@/lib/rate-limit';
import { login } from '@/lib/auth/session';
import { verifyPassword } from '@/lib/auth/password';
import { db } from '@/db/drizzle';
import { users, userRoles, roles } from '@/db/schema';
import { sanitizeInput } from '@/lib/sanitize';
import { getClientIp } from '@/lib/request-ip';
import { errorMeta, logError } from '@/lib/log-error';
import { apiSuccess, apiError, ERROR_CODES } from '@/lib/api-response';
import { getNow } from '@/lib/clock';

const loginSchema = z.object({
  email: z.email('Invalid email address'),
  // Passwords are opaque credentials: validate only that they are present and
  // never trim/collapse whitespace (the reset flow stores them verbatim).
  password: z.string().min(1, 'Password is required'),
});

export async function POST(request: NextRequest) {
  try {
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return apiError(ERROR_CODES.VALIDATION_ERROR, 'Malformed JSON body', { status: 400 });
    }

    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return apiError(ERROR_CODES.VALIDATION_ERROR, 'Invalid input', { status: 400 });
    }

    const record = body as Record<string, unknown>;
    // Emails are normalized; passwords are passed through untouched.
    const sanitizedBody = {
      email: typeof record.email === 'string' ? sanitizeInput(record.email, 'email') : '',
      password: record.password,
    };

    const { email, password } = loginSchema.parse(sanitizedBody);

    // Throttle by caller IP and by normalized email so both credential
    // spraying across accounts and targeting one account are limited.
    const ip = getClientIp(request);
    const { success: ipSuccess } = await authIpRateLimit.limit(ip);
    if (!ipSuccess) {
      return apiError(
        ERROR_CODES.RATE_LIMIT_EXCEEDED,
        'Too many login attempts. Try again later.',
        { status: 429 }
      );
    }

    const normalizedEmail = email.trim().toLowerCase();
    const { success: emailSuccess } = await authRateLimit.limit(normalizedEmail);
    if (!emailSuccess) {
      return apiError(
        ERROR_CODES.RATE_LIMIT_EXCEEDED,
        'Too many login attempts. Try again later.',
        { status: 429 }
      );
    }

    // Find active user by email (case-insensitive); deactivated staff cannot sign in.
    const userResult = await db
      .select()
      .from(users)
      .where(and(sql`lower(${users.email}) = ${normalizedEmail}`, isNull(users.deletedAt)))
      .limit(1);
    if (userResult.length === 0) {
      return apiError(ERROR_CODES.UNAUTHORIZED, 'Invalid email or password', { status: 401 });
    }

    const user = userResult[0];

    // Additional user-based rate limiting for failed attempts
    const userLimiter = createUserRateLimiter(user.id, loginUserRateLimitMax, '15 m');
    const { success: userSuccess } = await userLimiter.limit(user.id);

    if (!userSuccess) {
      return apiError(
        ERROR_CODES.RATE_LIMIT_EXCEEDED,
        'Account temporarily locked due to too many failed attempts.',
        { status: 429 }
      );
    }
    // Record-only people have no credentials and can never log in
    if (!user.passwordHash) {
      return apiError(ERROR_CODES.UNAUTHORIZED, 'Invalid email or password', { status: 401 });
    }
    const passwordValid = await verifyPassword(password, user.passwordHash);

    if (!passwordValid) {
      return apiError(ERROR_CODES.UNAUTHORIZED, 'Invalid email or password', { status: 401 });
    }

    // Get user roles
    const userRoleResults = await db
      .select()
      .from(userRoles)
      .innerJoin(roles, eq(userRoles.roleId, roles.id))
      .where(eq(userRoles.userId, user.id));

    const rolesData = userRoleResults.map((r) => r.roles);

    // Update lastLoginAt
    await db.update(users).set({ lastLoginAt: getNow() }).where(eq(users.id, user.id));

    // Prepare client/session-safe user data (never expose the password hash)
    const { passwordHash: _passwordHash, ...safeUser } = user;
    const userWithRoles: UserWithRoles = { ...safeUser, roles: rolesData };

    await login(userWithRoles);

    return apiSuccess({ user: userWithRoles });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return apiError(ERROR_CODES.VALIDATION_ERROR, 'Invalid input', { status: 400 });
    }
    logError('auth', 'Login failed', errorMeta(error));
    return apiError(ERROR_CODES.INTERNAL_ERROR, 'Internal server error', { status: 500 });
  }
}
