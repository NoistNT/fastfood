import type { User } from '@/types/auth';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const selectQueues: unknown[][] = [];
const selectWheres: unknown[] = [];
let insertValues: unknown = null;
let insertCalls = 0;
let executeRows: unknown[] = [];
const executeCalls: unknown[] = [];
let order: string[] = [];

vi.mock('@/db/drizzle', () => ({
  db: {
    select: () => {
      const rows = selectQueues.shift() ?? [];
      const builder: Record<string, unknown> = {};
      builder.from = () => builder;
      builder.leftJoin = () => builder;
      builder.where = (where: unknown) => {
        selectWheres.push(where);
        return builder;
      };
      builder.limit = async () => rows;
      builder.then = (
        resolve: (value: unknown[]) => unknown,
        reject: (reason: unknown) => unknown
      ) => Promise.resolve(rows).then(resolve, reject);
      return builder;
    },
    insert: () => ({
      values: (values: unknown) => {
        insertValues = values;
        insertCalls += 1;
        order.push('insert');
        return Promise.resolve(undefined);
      },
    }),
    execute: async (query: unknown) => {
      executeCalls.push(query);
      order.push('execute');
      return { rows: executeRows };
    },
  },
}));

vi.mock('@/lib/auth/password');
vi.mock('@/lib/mail');

import { hashPassword } from '@/lib/auth/password';
import { sendPasswordResetEmail } from '@/lib/mail';
import {
  consumeResetToken,
  createStaffSetupLink,
  requestPasswordReset,
  requestPasswordResetSchema,
  resetPasswordSchema,
} from '@/lib/auth/reset-tokens';
import { sqlWalk } from '@/test/utils/sql-helpers';

const mockHashPassword = vi.mocked(hashPassword);
const mockSendPasswordResetEmail = vi.mocked(sendPasswordResetEmail);

const baseAccountRow: User & {
  roleId: number | null;
  roleName: string | null;
  roleDescription: string | null;
} = {
  id: 'user-1',
  name: 'Sam',
  email: 'sam@example.com',
  passwordHash: 'stored-hash',
  lastLoginAt: null,
  deletedAt: null,
  createdAt: new Date('2026-01-01T00:00:00.000Z'),
  updatedAt: new Date('2026-01-01T00:00:00.000Z'),
  roleId: null,
  roleName: null,
  roleDescription: null,
};

function identityRow(overrides: Partial<typeof baseAccountRow> = {}) {
  return { ...baseAccountRow, ...overrides };
}

describe('password reset link tokens', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-01-01T00:00:00.000Z'));
    vi.stubEnv('NEXT_PUBLIC_BASE_URL', 'https://app.example.com/');
    vi.stubEnv('NEXT_PUBLIC_DEMO_MODE', '');
    vi.stubEnv('RESEND_API_KEY', '');

    selectQueues.length = 0;
    selectWheres.length = 0;
    insertValues = null;
    insertCalls = 0;
    executeRows = [];
    executeCalls.length = 0;
    order = [];

    mockHashPassword.mockImplementation(async () => {
      order.push('hash');
      return 'hashed-password';
    });
    mockSendPasswordResetEmail.mockResolvedValue(undefined);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
  });

  describe('schemas', () => {
    it('validates reset requests and opaque password confirmation', () => {
      expect(requestPasswordResetSchema.safeParse({ email: 'not-an-email' }).success).toBe(false);
      expect(requestPasswordResetSchema.safeParse({ email: 'user@example.com' }).success).toBe(
        true
      );

      expect(
        resetPasswordSchema.safeParse({
          token: 't',
          password: 'weak',
          confirmPassword: 'weak',
        }).success
      ).toBe(false);
      expect(
        resetPasswordSchema.safeParse({
          token: 't',
          password: 'ValidPass1',
          confirmPassword: 'Mismatch1',
        }).success
      ).toBe(false);
      expect(
        resetPasswordSchema.safeParse({
          token: 't',
          password: ' New  Password1 ',
          confirmPassword: ' New  Password1 ',
        }).success
      ).toBe(true);
    });
  });

  describe('requestPasswordReset', () => {
    it('issues a one-hour reset token for an active user and emails the ready link', async () => {
      selectQueues.push([identityRow({ id: 'user-1' })]);

      await requestPasswordReset(' Mixed@Example.com ');

      expect(selectWheres).toHaveLength(1);
      const whereSql = sqlWalk(selectWheres[0]);
      expect(whereSql.text).toMatch(/lower/i);
      expect(whereSql.text).toContain('email');
      expect(whereSql.text).toContain('deleted_at');
      expect(whereSql.values).toContain('mixed@example.com');

      expect(insertCalls).toBe(1);
      const inserted = insertValues as {
        userId: string;
        token: string;
        expiresAt: Date;
      };
      expect(inserted.userId).toBe('user-1');
      expect(inserted.token).toMatch(/^[0-9a-f]{64}$/);
      expect(inserted.expiresAt.toISOString()).toBe('2026-01-01T01:00:00.000Z');
      expect(mockSendPasswordResetEmail).toHaveBeenCalledWith(
        'mixed@example.com',
        `https://app.example.com/reset-password?token=${inserted.token}`
      );
      expect(order).toEqual(['insert']);
    });

    it('does nothing for unknown or inactive users', async () => {
      selectQueues.push([]);

      await requestPasswordReset('missing@example.com');

      expect(insertCalls).toBe(0);
      expect(mockSendPasswordResetEmail).not.toHaveBeenCalled();
    });

    it('skips lookup, issuance, and email in demo mode', async () => {
      vi.stubEnv('NEXT_PUBLIC_DEMO_MODE', 'true');

      await requestPasswordReset('user@example.com');

      expect(selectWheres).toHaveLength(0);
      expect(insertCalls).toBe(0);
      expect(mockSendPasswordResetEmail).not.toHaveBeenCalled();
    });
  });

  describe('createStaffSetupLink', () => {
    const activeUser = identityRow({ id: 'staff-1', email: 'sam@example.com', deletedAt: null });

    it('returns a copyable link and skips email unless requested', async () => {
      selectQueues.push([activeUser]);

      const result = await createStaffSetupLink('staff-1');

      expect(result).toEqual({
        ok: true,
        url: expect.stringMatching(
          /^https:\/\/app\.example\.com\/reset-password\?token=[0-9a-f]{64}$/
        ),
        emailSent: false,
      });
      const inserted = insertValues as { userId: string; token: string };
      expect(inserted.userId).toBe('staff-1');
      expect(result.ok && result.url).toBe(
        `https://app.example.com/reset-password?token=${inserted.token}`
      );
      expect(mockSendPasswordResetEmail).not.toHaveBeenCalled();
    });

    it('distinguishes missing and inactive staff accounts without issuing tokens', async () => {
      selectQueues.push([]);
      await expect(createStaffSetupLink('missing')).resolves.toEqual({
        ok: false,
        reason: 'not_found',
      });

      selectQueues.push([
        identityRow({ id: 'staff-1', deletedAt: new Date('2026-01-01T00:00:00Z') }),
      ]);
      await expect(createStaffSetupLink('staff-1')).resolves.toEqual({
        ok: false,
        reason: 'inactive',
      });

      expect(insertCalls).toBe(0);
      expect(mockSendPasswordResetEmail).not.toHaveBeenCalled();
    });

    it('sends the ready link when email is configured and requested', async () => {
      vi.stubEnv('RESEND_API_KEY', 'test-key');
      selectQueues.push([activeUser]);

      const result = await createStaffSetupLink('staff-1', { sendEmail: true });

      const inserted = insertValues as { token: string };
      expect(mockSendPasswordResetEmail).toHaveBeenCalledWith(
        'sam@example.com',
        `https://app.example.com/reset-password?token=${inserted.token}`
      );
      expect(result).toEqual({
        ok: true,
        url: `https://app.example.com/reset-password?token=${inserted.token}`,
        emailSent: true,
      });
    });

    it('keeps the link when email delivery fails', async () => {
      vi.stubEnv('RESEND_API_KEY', 'test-key');
      selectQueues.push([activeUser]);
      mockSendPasswordResetEmail.mockRejectedValueOnce(new Error('mail down'));

      const result = await createStaffSetupLink('staff-1', { sendEmail: true });

      expect(result).toEqual({
        ok: true,
        url: expect.stringContaining('/reset-password?token='),
        emailSent: false,
      });
    });

    it('does not email in demo mode or without a configured key but still issues the link', async () => {
      vi.stubEnv('NEXT_PUBLIC_DEMO_MODE', 'true');
      vi.stubEnv('RESEND_API_KEY', 'test-key');
      selectQueues.push([activeUser]);

      const demoResult = await createStaffSetupLink('staff-1', { sendEmail: true });
      expect(demoResult).toMatchObject({ ok: true, emailSent: false });
      expect(mockSendPasswordResetEmail).not.toHaveBeenCalled();

      vi.stubEnv('NEXT_PUBLIC_DEMO_MODE', '');
      vi.stubEnv('RESEND_API_KEY', '');
      selectQueues.push([activeUser]);

      const noKeyResult = await createStaffSetupLink('staff-1', { sendEmail: true });
      expect(noKeyResult).toMatchObject({ ok: true, emailSent: false });
      expect(mockSendPasswordResetEmail).not.toHaveBeenCalled();
      expect(insertCalls).toBe(2);
    });
  });

  describe('consumeResetToken', () => {
    it('hashes before the atomic consume-and-update CTE and reports success', async () => {
      executeRows = [{ id: 'user-1' }];

      const result = await consumeResetToken('valid-token', 'NewPassword123');

      expect(result).toEqual({ ok: true });
      expect(mockHashPassword).toHaveBeenCalledWith('NewPassword123');
      expect(executeCalls).toHaveLength(1);
      expect(order).toEqual(['hash', 'execute']);

      const querySql = sqlWalk(executeCalls[0]);
      expect(querySql.text).toMatch(/DELETE FROM/i);
      expect(querySql.text).toMatch(/RETURNING user_id/i);
      expect(querySql.text).toMatch(/UPDATE/i);
      expect(querySql.text).toMatch(/SELECT user_id FROM consumed/i);
      expect(querySql.text).toMatch(/RETURNING id/i);
      expect(querySql.text.match(/::timestamp/g)).toHaveLength(2);

      expect(querySql.values).toEqual(expect.arrayContaining(['valid-token', 'hashed-password']));
      expect(querySql.values).toContain('2026-01-01T00:00:00.000Z');
    });

    it('returns invalid_token when the token is missing, expired, or already consumed', async () => {
      executeRows = [];
      await expect(consumeResetToken('used-token', 'NewPassword123')).resolves.toEqual({
        ok: false,
        reason: 'invalid_token',
      });

      executeRows = [{ id: 'user-1' }];
      await expect(consumeResetToken('single-use', 'NewPassword123')).resolves.toEqual({
        ok: true,
      });
      executeRows = [];
      await expect(consumeResetToken('single-use', 'NewPassword123')).resolves.toEqual({
        ok: false,
        reason: 'invalid_token',
      });
    });

    it('hashes whitespace-bearing passwords verbatim', async () => {
      executeRows = [{ id: 'user-1' }];

      await consumeResetToken('valid-token', ' New  Password1 ');

      expect(mockHashPassword).toHaveBeenCalledWith(' New  Password1 ');
    });
  });
});
