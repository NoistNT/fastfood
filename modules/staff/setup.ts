import crypto from 'crypto';

import { and, eq, isNull } from 'drizzle-orm';

import { db } from '@/db/drizzle';
import { passwordResetTokens, users } from '@/db/schema';
import { isDemoMode } from '@/lib/demo';
import { sendPasswordResetEmail } from '@/lib/mail';

export interface SetupLinkResult {
  url: string;
  emailSent: boolean;
}

/**
 * Creates a password setup/reset token using the existing reset flow and
 * returns a copyable link to /reset-password?token=… for admins to share.
 * Email delivery is best-effort when Resend is configured.
 */
export async function createStaffSetupLink(
  staffId: string,
  options: { sendEmail?: boolean } = {}
): Promise<SetupLinkResult | null> {
  const [user] = await db
    .select({ id: users.id, email: users.email })
    .from(users)
    .where(and(eq(users.id, staffId), isNull(users.deletedAt)))
    .limit(1);
  if (!user) return null;

  const token = crypto.randomBytes(32).toString('hex');
  const expiresAt = new Date(Date.now() + 60 * 60 * 1000);
  await db.insert(passwordResetTokens).values({ userId: staffId, token, expiresAt });

  const baseUrl = (process.env.NEXT_PUBLIC_BASE_URL ?? '').replace(/\/$/, '');
  const url = `${baseUrl}/reset-password?token=${token}`;

  let emailSent = false;
  if (options.sendEmail && !isDemoMode() && user.email && process.env.RESEND_API_KEY) {
    try {
      await sendPasswordResetEmail(user.email, token);
      emailSent = true;
    } catch {
      emailSent = false;
    }
  }

  return { url, emailSent };
}
