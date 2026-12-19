import crypto from 'crypto';

import { z } from 'zod';
import { and, isNull, sql } from 'drizzle-orm';

import { db } from '@/db/drizzle';
import { users, passwordResetTokens } from '@/db/schema';
import { isDemoMode } from '@/lib/demo';
import { passwordResetRateLimit } from '@/lib/rate-limit';
import { sendPasswordResetEmail } from '@/lib/mail';
import { sanitizeInput } from '@/lib/sanitize';
import { apiSuccess, apiError, ERROR_CODES } from '@/lib/api-response';
import { getClientIp } from '@/lib/request-ip';

const requestPasswordResetSchema = z.object({
  email: z.email(),
});

export async function POST(req: Request) {
  const ip = getClientIp(req);
  const { success } = await passwordResetRateLimit.limit(ip);
  if (!success) {
    return apiError(
      ERROR_CODES.RATE_LIMIT_EXCEEDED,
      'Too many password reset requests. Try again later.',
      { status: 429 }
    );
  }

  try {
    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return apiError(ERROR_CODES.VALIDATION_ERROR, 'Malformed JSON body', { status: 400 });
    }

    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return apiError(ERROR_CODES.VALIDATION_ERROR, 'Invalid email format', { status: 400 });
    }

    const record = body as Record<string, unknown>;
    // Sanitize email before validation
    const sanitizedBody = {
      email: typeof record.email === 'string' ? sanitizeInput(record.email, 'email') : '',
    };

    const { email } = requestPasswordResetSchema.parse(sanitizedBody);

    if (isDemoMode()) {
      return apiSuccess({
        message: 'If your email is in our system, you will receive a password reset link.',
      });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const [user] = await db
      .select({ id: users.id })
      .from(users)
      .where(and(sql`lower(${users.email}) = ${normalizedEmail}`, isNull(users.deletedAt)))
      .limit(1);

    if (user) {
      const token = crypto.randomBytes(32).toString('hex');
      const expiresAt = new Date(Date.now() + 60 * 60 * 1000); // 1 hour

      await db.insert(passwordResetTokens).values({
        userId: user.id,
        token,
        expiresAt,
      });

      await sendPasswordResetEmail(normalizedEmail, token);
    }

    return apiSuccess({
      message: 'If your email is in our system, you will receive a password reset link.',
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return apiError(ERROR_CODES.VALIDATION_ERROR, 'Invalid email format', { status: 400 });
    }
    return apiError(ERROR_CODES.INTERNAL_ERROR, 'Internal server error', { status: 500 });
  }
}
