// Mock dependencies before imports
vi.mock('@/lib/auth/password');
vi.mock('@/lib/api-response');
vi.mock('@/db/drizzle');

import { describe, expect, it, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

import { POST as resetPassword } from '@/app/api/auth/password-reset/reset/route';
import { hashPassword } from '@/lib/auth/password';
import { apiSuccess, apiError } from '@/lib/api-response';
import { db } from '@/db/drizzle';

const mockHashPassword = vi.mocked(hashPassword);
const mockApiSuccess = vi.mocked(apiSuccess);
const mockApiError = vi.mocked(apiError);
const mockDb = vi.mocked(db);

function requestWith(body: unknown) {
  return new NextRequest('http://localhost:3000/api/auth/password-reset/reset', {
    method: 'POST',
    body: JSON.stringify(body),
  });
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
  };
  walk(node);
  return out;
}

describe('/api/auth/password-reset/reset', () => {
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
        }) as never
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
        }) as never
    );

    // Mock password hashing
    mockHashPassword.mockResolvedValue('hashed-password');

    // Mock the atomic consume-and-update CTE: no valid token by default
    mockDb.execute.mockResolvedValue({ rows: [] } as never);
  });

  describe('POST /api/auth/password-reset/reset', () => {
    it('consumes the token and updates the password in one atomic CTE', async () => {
      const order: string[] = [];
      mockHashPassword.mockImplementationOnce(async () => {
        order.push('hash');
        return 'hashed-password';
      });
      mockDb.execute.mockImplementationOnce(((query: unknown) => {
        order.push('execute');
        const sqlText = collectSqlText(query).join(' ');
        expect(sqlText).toMatch(/DELETE FROM/i);
        expect(sqlText).toMatch(/RETURNING user_id/i);
        expect(sqlText).toMatch(/UPDATE/i);
        expect(sqlText).toMatch(/SELECT user_id FROM consumed/i);
        expect(sqlText).toMatch(/RETURNING id/i);
        expect(sqlText).toMatch(/\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z\s*::timestamp/i);
        expect(order).toEqual(['hash', 'execute']);
        return Promise.resolve({ rows: [{ id: 'user-1' }] });
      }) as never);

      const response = await resetPassword(
        requestWith({
          token: 'valid-token',
          password: 'NewPassword123',
          confirmPassword: 'NewPassword123',
        })
      );
      const result = await response.json();

      expect(response.status).toBe(200);
      expect(result.success).toBe(true);
      expect(result.data.message).toBe('Password has been reset successfully.');
      expect(mockHashPassword).toHaveBeenCalledWith('NewPassword123');
      expect(mockDb.execute).toHaveBeenCalledTimes(1);
      // No separate read/update/delete statements outside the single CTE.
      expect(mockDb.update).not.toHaveBeenCalled();
      expect(mockDb.delete).not.toHaveBeenCalled();
    });

    it('returns 400 when the atomic CTE consumes no token', async () => {
      const response = await resetPassword(
        requestWith({
          token: 'already-used-token',
          password: 'NewPassword123',
          confirmPassword: 'NewPassword123',
        })
      );
      const result = await response.json();

      expect(response.status).toBe(400);
      expect(result.success).toBe(false);
      expect(result.error.code).toBe('VALIDATION_ERROR');
      expect(result.error.message).toBe('Invalid or expired token');
    });

    it('rejects a second use of an already-consumed token', async () => {
      mockDb.execute
        .mockResolvedValueOnce({ rows: [{ id: 'user-1' }] } as never)
        .mockResolvedValueOnce({ rows: [] } as never);

      const payload = {
        token: 'single-use-token',
        password: 'NewPassword123',
        confirmPassword: 'NewPassword123',
      };
      const first = await resetPassword(requestWith(payload));
      const second = await resetPassword(requestWith(payload));

      expect(first.status).toBe(200);
      expect(second.status).toBe(400);
      expect((await second.json()).error.message).toBe('Invalid or expired token');
    });

    it('keeps whitespace-bearing passwords opaque and hashes them verbatim', async () => {
      mockDb.execute.mockResolvedValueOnce({ rows: [{ id: 'user-1' }] } as never);

      const response = await resetPassword(
        requestWith({
          token: 'valid-token',
          password: ' New  Password1 ',
          confirmPassword: ' New  Password1 ',
        })
      );

      expect(response.status).toBe(200);
      expect(mockHashPassword).toHaveBeenCalledWith(' New  Password1 ');
    });

    it('should validate password requirements', async () => {
      const response = await resetPassword(
        requestWith({
          token: 'valid-token',
          password: 'weak',
          confirmPassword: 'weak',
        })
      );
      const result = await response.json();

      expect(response.status).toBe(400);
      expect(result.success).toBe(false);
      expect(result.error.code).toBe('VALIDATION_ERROR');
    });

    it('returns 400 for malformed JSON bodies', async () => {
      const request = new NextRequest('http://localhost:3000/api/auth/password-reset/reset', {
        method: 'POST',
        body: '{invalid',
      });

      const response = await resetPassword(request);
      const result = await response.json();

      expect(response.status).toBe(400);
      expect(result.error.code).toBe('VALIDATION_ERROR');
      expect(mockDb.execute).not.toHaveBeenCalled();
    });
  });
});
