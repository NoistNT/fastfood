// Mock dependencies before imports
vi.mock('@/lib/rate-limit', () => ({
  passwordResetRateLimit: {
    limit: vi.fn(),
  },
}));
vi.mock('@/lib/mail');
vi.mock('@/lib/sanitize');
vi.mock('@/lib/api-response');
vi.mock('@/db/drizzle');

import type { User } from '@/types/auth';

import { describe, expect, it, vi, beforeEach } from 'vitest';

import { POST as requestPasswordReset } from '@/app/api/auth/password-reset/request/route';
import { passwordResetRateLimit } from '@/lib/rate-limit';
import { sendPasswordResetEmail } from '@/lib/mail';
import { sanitizeInput } from '@/lib/sanitize';
import { apiSuccess, apiError } from '@/lib/api-response';
import { db } from '@/db/drizzle';

const mockPasswordResetRateLimit = vi.mocked(passwordResetRateLimit);
const mockSendPasswordResetEmail = vi.mocked(sendPasswordResetEmail);
const mockSanitizeInput = vi.mocked(sanitizeInput);
const mockApiSuccess = vi.mocked(apiSuccess);
const mockApiError = vi.mocked(apiError);
const mockDb = vi.mocked(db);

const baseAccountRow: User & {
  roleId: number | null;
  roleName: string | null;
  roleDescription: string | null;
} = {
  id: 'user-1',
  name: 'User',
  email: 'user@example.com',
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

function mockUserLookup(rows: unknown[]) {
  const builder: Record<string, unknown> = {};
  const where = vi.fn((clause: unknown) => {
    builder.lastWhere = clause;
    return builder;
  });
  builder.from = vi.fn(() => builder);
  builder.leftJoin = vi.fn(() => builder);
  builder.where = where;
  builder.limit = vi.fn(() => builder);
  builder.then = (resolve: (value: unknown[]) => unknown, reject: (reason: unknown) => unknown) =>
    Promise.resolve(rows).then(resolve, reject);
  mockDb.select.mockReturnValue(builder as any);
  return where;
}

function collectSqlText(node: unknown): string[] {
  const out: string[] = [];
  const seen = new Set<unknown>();
  const walk = (value: unknown) => {
    if (typeof value === 'string') {
      out.push(value);
      return;
    }
    if (!value || typeof value !== 'object' || seen.has(value)) return;
    seen.add(value);
    if (Array.isArray(value)) {
      value.forEach(walk);
      return;
    }
    const record = value as Record<string, unknown>;
    if (Array.isArray(record.queryChunks)) walk(record.queryChunks);
    if ('value' in record) walk(record.value);
    if (typeof record.name === 'string') out.push(record.name);
  };
  walk(node);
  return out;
}

describe('/api/auth/password-reset/request', () => {
  beforeEach(() => {
    vi.clearAllMocks();

    // Set up default mock responses
    mockApiSuccess.mockImplementation(
      (data) =>
        ({
          json: () =>
            Promise.resolve({
              success: true,
              data,
              meta: { timestamp: new Date().toISOString() },
            }),
          status: 200,
        }) as any
    );

    mockApiError.mockImplementation(
      (code, message, options) =>
        ({
          json: () =>
            Promise.resolve({
              success: false,
              error: { code, message },
              meta: { timestamp: new Date().toISOString() },
            }),
          status: options?.status ?? 500,
        }) as any
    );

    // Mock sanitizeInput to return input as is
    mockSanitizeInput.mockImplementation((input) => input);

    // Mock rate limiters
    mockPasswordResetRateLimit.limit.mockResolvedValue({
      success: true,
      limit: 3,
      remaining: 2,
      reset: Date.now() + 3600000,
      pending: Promise.resolve(),
    });

    mockUserLookup([]);

    mockDb.insert.mockReturnValue({
      values: vi.fn().mockResolvedValue(undefined),
    } as any);

    // Mock email sending
    mockSendPasswordResetEmail.mockResolvedValue(undefined);
  });

  describe('POST /api/auth/password-reset/request', () => {
    it('should send reset email for existing user', async () => {
      mockUserLookup([identityRow({ id: 'user-1', email: 'user@example.com' })]);

      const response = await requestPasswordReset(
        new Request('http://localhost:3000/api/auth/password-reset/request', {
          method: 'POST',
          body: JSON.stringify({ email: 'user@example.com' }),
          headers: { 'x-forwarded-for': '127.0.0.1' },
        })
      );
      const result = await response.json();

      expect(response.status).toBe(200);
      expect(result.success).toBe(true);
      expect(result.data.message).toBe(
        'If your email is in our system, you will receive a password reset link.'
      );
      expect(mockSanitizeInput).toHaveBeenCalledWith('user@example.com', 'email');
      expect(mockSendPasswordResetEmail).toHaveBeenCalledWith(
        'user@example.com',
        expect.stringMatching(/\/reset-password\?token=[0-9a-f]{64}$/)
      );
    });

    it('looks up users case-insensitively via lower(email) like login', async () => {
      const where = mockUserLookup([identityRow({ id: 'user-1', email: 'Mixed@Example.com' })]);

      const response = await requestPasswordReset(
        new Request('http://localhost:3000/api/auth/password-reset/request', {
          method: 'POST',
          body: JSON.stringify({ email: 'Mixed@Example.com' }),
          headers: { 'x-forwarded-for': '127.0.0.1' },
        })
      );

      expect(response.status).toBe(200);
      expect(mockDb.select).toHaveBeenCalledTimes(1);
      const sqlChunks = collectSqlText(where.mock.calls[0][0]);
      expect(sqlChunks.some((chunk) => chunk.includes('lower'))).toBe(true);
      expect(sqlChunks).toContain('email');
      expect(mockSendPasswordResetEmail).toHaveBeenCalledWith(
        'mixed@example.com',
        expect.stringMatching(/\/reset-password\?token=[0-9a-f]{64}$/)
      );
    });

    it('should not send email for non-existent user but still return success', async () => {
      const response = await requestPasswordReset(
        new Request('http://localhost:3000/api/auth/password-reset/request', {
          method: 'POST',
          body: JSON.stringify({ email: 'nonexistent@example.com' }),
          headers: { 'x-forwarded-for': '127.0.0.1' },
        })
      );
      const result = await response.json();

      expect(response.status).toBe(200);
      expect(result.success).toBe(true);
      expect(result.data.message).toBe(
        'If your email is in our system, you will receive a password reset link.'
      );
      expect(mockSendPasswordResetEmail).not.toHaveBeenCalled();
    });

    it('should validate email format', async () => {
      const response = await requestPasswordReset(
        new Request('http://localhost:3000/api/auth/password-reset/request', {
          method: 'POST',
          body: JSON.stringify({ email: 'invalid-email' }),
          headers: { 'x-forwarded-for': '127.0.0.1' },
        })
      );
      const result = await response.json();

      expect(response.status).toBe(400);
      expect(result.success).toBe(false);
      expect(result.error.code).toBe('VALIDATION_ERROR');
    });

    it('returns 400 for malformed JSON bodies', async () => {
      const response = await requestPasswordReset(
        new Request('http://localhost:3000/api/auth/password-reset/request', {
          method: 'POST',
          body: '{invalid',
          headers: { 'x-forwarded-for': '127.0.0.1' },
        })
      );
      const result = await response.json();

      expect(response.status).toBe(400);
      expect(result.error.code).toBe('VALIDATION_ERROR');
      expect(mockSendPasswordResetEmail).not.toHaveBeenCalled();
    });
  });
});
