import type { NextRequest } from 'next/server';

import { z } from 'zod';
import { eq } from 'drizzle-orm';

import {
  authIpRateLimit,
  authRateLimit,
  createUserRateLimiter,
  loginUserRateLimitMax,
} from '@/lib/rate-limit';
import { findActiveLoginAccountByEmail, normalizeEmail } from '@/lib/auth/identity';
import { login } from '@/lib/auth/session';
import { db } from '@/db/drizzle';
import { users } from '@/db/schema';
import { sanitizeInput } from '@/lib/sanitize';
import { getClientIp } from '@/lib/request-ip';
import { apiSuccess, apiError, ERROR_CODES } from '@/lib/api-response';
import { parseSchema, readJsonBody, routeError } from '@/lib/api-route';
import { isRecord } from '@/lib/type-guards';
import { getNow } from '@/lib/clock';

const loginSchema = z.object({
  email: z.email('Invalid email address'),
  // Passwords are opaque credentials: validate only that they are present and
  // never trim/collapse whitespace (the reset flow stores them verbatim).
  password: z.string().min(1, 'Password is required'),
});

export async function POST(request: NextRequest) {
  try {
    const raw = await readJsonBody(request);
    if (!raw.ok) return raw.response;

    if (!isRecord(raw.body)) {
      return apiError(ERROR_CODES.VALIDATION_ERROR, 'Invalid input', { status: 400 });
    }

    const record = raw.body;
    // Emails are normalized; passwords are passed through untouched.
    const sanitizedBody = {
      email: typeof record.email === 'string' ? sanitizeInput(record.email, 'email') : '',
      password: record.password,
    };

    const parsed = parseSchema(loginSchema, sanitizedBody, { validationMessage: 'Invalid input' });
    if (!parsed.ok) return parsed.response;
    const { email, password } = parsed.data;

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

    const normalizedEmail = normalizeEmail(email);
    const { success: emailSuccess } = await authRateLimit.limit(normalizedEmail);
    if (!emailSuccess) {
      return apiError(
        ERROR_CODES.RATE_LIMIT_EXCEEDED,
        'Too many login attempts. Try again later.',
        { status: 429 }
      );
    }

    // Find active user by email (case-insensitive); deactivated staff cannot sign in.
    const account = await findActiveLoginAccountByEmail(normalizedEmail);
    if (!account) {
      return apiError(ERROR_CODES.UNAUTHORIZED, 'Invalid email or password', { status: 401 });
    }
    const user = account.user;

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
    if (!(await account.verifyPassword(password))) {
      return apiError(ERROR_CODES.UNAUTHORIZED, 'Invalid email or password', { status: 401 });
    }

    const userWithRoles = await account.loadUserWithRoles();

    // Update lastLoginAt
    await db.update(users).set({ lastLoginAt: getNow() }).where(eq(users.id, user.id));

    await login(userWithRoles);

    return apiSuccess({ user: userWithRoles });
  } catch (error) {
    return routeError(error, {
      scope: 'auth',
      logMessage: 'Login failed',
      fallbackMessage: 'Internal server error',
      zodMessage: 'Invalid input',
    });
  }
}
