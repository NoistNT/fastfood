import crypto from 'crypto';

import { z } from 'zod';
import { and, eq, isNull, sql } from 'drizzle-orm';

import { db } from '@/db/drizzle';
import { passwordResetTokens, users } from '@/db/schema';
import { hashPassword } from '@/lib/auth/password';
import { isDemoMode } from '@/lib/demo';
import { sendPasswordResetEmail } from '@/lib/mail';

const RESET_TOKEN_BYTES = 32;
const RESET_TOKEN_TTL_MS = 60 * 60 * 1000;

export const requestPasswordResetSchema = z.object({
  email: z.email(),
});

export const resetPasswordSchema = z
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

export type StaffSetupLinkResult =
  { ok: true; url: string; emailSent: boolean } | { ok: false; reason: 'not_found' | 'inactive' };

export type ConsumeResetTokenResult = { ok: true } | { ok: false; reason: 'invalid_token' };

function buildResetLink(token: string): string {
  const baseUrl = (process.env.NEXT_PUBLIC_BASE_URL ?? '').replace(/\/$/, '');
  return `${baseUrl}/reset-password?token=${token}`;
}

async function issueResetLink(userId: string): Promise<string> {
  const token = crypto.randomBytes(RESET_TOKEN_BYTES).toString('hex');
  const expiresAt = new Date(Date.now() + RESET_TOKEN_TTL_MS);
  await db.insert(passwordResetTokens).values({ userId, token, expiresAt });
  return buildResetLink(token);
}

/**
 * Issues a one-hour reset link for an active account matched case-insensitively
 * by email and sends it through the email adapter. Demo mode is a no-op. The
 * route answers with the same generic message regardless of the result.
 */
export async function requestPasswordReset(email: string): Promise<void> {
  if (isDemoMode()) return;

  const normalizedEmail = email.trim().toLowerCase();
  const [user] = await db
    .select({ id: users.id })
    .from(users)
    .where(and(sql`lower(${users.email}) = ${normalizedEmail}`, isNull(users.deletedAt)))
    .limit(1);

  if (!user) return;

  const url = await issueResetLink(user.id);
  await sendPasswordResetEmail(normalizedEmail, url);
}

/**
 * Creates a one-hour setup/reset link for an active staff account. Email
 * delivery is best-effort when Resend is configured and demo mode is off.
 */
export async function createStaffSetupLink(
  staffId: string,
  options: { sendEmail?: boolean } = {}
): Promise<StaffSetupLinkResult> {
  const [user] = await db
    .select({ id: users.id, email: users.email, deletedAt: users.deletedAt })
    .from(users)
    .where(eq(users.id, staffId))
    .limit(1);
  if (!user) return { ok: false, reason: 'not_found' };
  if (user.deletedAt !== null) return { ok: false, reason: 'inactive' };

  const url = await issueResetLink(staffId);

  let emailSent = false;
  if (options.sendEmail && !isDemoMode() && user.email && process.env.RESEND_API_KEY) {
    try {
      await sendPasswordResetEmail(user.email, url);
      emailSent = true;
    } catch {
      emailSent = false;
    }
  }

  return { ok: true, url, emailSent };
}

/**
 * Consumes a valid, unexpired reset token and replaces the owner's password in
 * one data-modifying CTE. Hashing happens before the statement so the token row
 * lock is held only for the atomic consume-and-update, and concurrent reuse can
 * only ever consume the token once (neon-http has no interactive transactions).
 */
export async function consumeResetToken(
  token: string,
  password: string
): Promise<ConsumeResetTokenResult> {
  const passwordHash = await hashPassword(password);
  // Bind an explicit UTC timestamp string (Drizzle's timestamp encoder uses
  // toISOString) instead of a raw Date or DB `now()`: raw Dates sent through
  // the driver keep the server-local offset, which timestamp-without-tz
  // columns ignore, shifting validity/updated_at outside UTC.
  const nowIso = new Date().toISOString();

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
    return { ok: false, reason: 'invalid_token' };
  }

  return { ok: true };
}
