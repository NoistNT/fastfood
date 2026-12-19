import type { UserWithRoles } from '@/types/auth';

import { NextResponse } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';

vi.mock('@/lib/auth/guards', () => ({
  requireAdmin: vi.fn(),
  requireOperationalRole: vi.fn(),
  requireDeliveryRole: vi.fn(),
}));
vi.mock('@/lib/csrf', () => ({
  getCSRFTokenFromRequest: vi.fn(),
  verifyCSRFToken: vi.fn(),
}));
vi.mock('@/lib/demo-guard', () => ({
  checkDemoMutationLimit: vi.fn(),
}));

import { apiError, ERROR_CODES } from '@/lib/api-response';
import {
  authorizeMutation,
  authorizeRole,
  isPlainJsonObject,
  parseJsonRequest,
  parseSchema,
  parseUuidParam,
  readJsonBody,
  routeError,
} from '@/lib/api-route';
import { requireAdmin, requireDeliveryRole, requireOperationalRole } from '@/lib/auth/guards';
import { getCSRFTokenFromRequest, verifyCSRFToken } from '@/lib/csrf';
import { checkDemoMutationLimit } from '@/lib/demo-guard';

const mockRequireAdmin = vi.mocked(requireAdmin);
const mockRequireOperational = vi.mocked(requireOperationalRole);
const mockRequireDelivery = vi.mocked(requireDeliveryRole);
const mockGetCSRFToken = vi.mocked(getCSRFTokenFromRequest);
const mockVerifyCSRF = vi.mocked(verifyCSRFToken);
const mockDemoLimit = vi.mocked(checkDemoMutationLimit);

const user: UserWithRoles = {
  id: '550e8400-e29b-41d4-a716-446655440000',
  email: 'admin@example.com',
  name: 'Admin',
  lastLoginAt: null,
  deletedAt: null,
  createdAt: new Date(),
  updatedAt: new Date(),
  roles: [{ id: 1, name: 'admin', description: null }],
};

function request(body?: string) {
  return new Request('http://localhost:3000/api/test', {
    method: 'POST',
    ...(body !== undefined ? { body } : {}),
  });
}

describe('api route guard seam', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockDemoLimit.mockResolvedValue(null);
    mockRequireAdmin.mockResolvedValue({ ok: true, user });
    mockRequireOperational.mockResolvedValue({ ok: true, user });
    mockRequireDelivery.mockResolvedValue({ ok: true, user });
    mockGetCSRFToken.mockResolvedValue('token');
    mockVerifyCSRF.mockResolvedValue(true);
  });

  it('authorizes mutations in fixed demo -> guard -> CSRF order', async () => {
    const order: string[] = [];
    mockDemoLimit.mockImplementation(async () => {
      order.push('demo');
      return null;
    });
    mockRequireAdmin.mockImplementation(async () => {
      order.push('guard');
      return { ok: true, user };
    });
    mockGetCSRFToken.mockImplementation(async () => {
      order.push('csrf-read');
      return 'token';
    });
    mockVerifyCSRF.mockImplementation(async () => {
      order.push('csrf-verify');
      return true;
    });

    const result = await authorizeMutation(request(), { role: 'admin' });

    expect(result).toEqual({ ok: true, user });
    expect(order).toEqual(['demo', 'guard', 'csrf-read', 'csrf-verify']);
    expect(mockVerifyCSRF).toHaveBeenCalledWith('token', user.id);
  });

  it('stops at the demo limit before guard or CSRF', async () => {
    mockDemoLimit.mockResolvedValue(
      NextResponse.json(
        { success: false, error: { code: 'RATE_LIMIT_EXCEEDED', message: 'limited' } },
        { status: 429 }
      )
    );

    const result = await authorizeMutation(request(), { role: 'admin' });

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.response.status).toBe(429);
    expect(mockRequireAdmin).not.toHaveBeenCalled();
    expect(mockGetCSRFToken).not.toHaveBeenCalled();
    expect(mockVerifyCSRF).not.toHaveBeenCalled();
  });

  it('maps guard failures without touching CSRF', async () => {
    mockRequireOperational.mockResolvedValue({ ok: false, reason: 'unauthorized' });
    const unauthorized = await authorizeMutation(request(), { role: 'operational' });
    expect(unauthorized.ok).toBe(false);
    if (!unauthorized.ok) {
      expect(unauthorized.response.status).toBe(401);
      expect((await unauthorized.response.json()).error).toEqual({
        code: ERROR_CODES.UNAUTHORIZED,
        message: 'Authentication required',
      });
    }

    mockRequireAdmin.mockResolvedValue({ ok: false, reason: 'forbidden' });
    const forbidden = await authorizeRole('admin');
    expect(forbidden.ok).toBe(false);
    if (!forbidden.ok) {
      expect(forbidden.response.status).toBe(403);
      expect((await forbidden.response.json()).error).toEqual({
        code: ERROR_CODES.FORBIDDEN,
        message: 'Forbidden',
      });
    }
    expect(mockGetCSRFToken).not.toHaveBeenCalled();
    expect(mockVerifyCSRF).not.toHaveBeenCalled();
  });

  it('rejects missing or invalid CSRF tokens against the resolved guard user', async () => {
    mockGetCSRFToken.mockResolvedValue(null);
    const missing = await authorizeMutation(request(), { role: 'admin' });
    expect(missing.ok).toBe(false);
    if (!missing.ok) {
      expect(missing.response.status).toBe(403);
      expect((await missing.response.json()).error.code).toBe(ERROR_CODES.CSRF_INVALID);
    }
    expect(mockVerifyCSRF).not.toHaveBeenCalled();

    mockGetCSRFToken.mockResolvedValue('bad');
    mockVerifyCSRF.mockResolvedValue(false);
    const invalid = await authorizeMutation(request(), { role: 'admin' });
    expect(invalid.ok).toBe(false);
    if (!invalid.ok) expect(invalid.response.status).toBe(403);
    expect(mockVerifyCSRF).toHaveBeenCalledWith('bad', user.id);
  });

  it('keeps guards internal behavior for reads and delivery callers', async () => {
    const result = await authorizeRole('delivery');
    expect(result).toEqual({ ok: true, user });
    expect(mockRequireDelivery).toHaveBeenCalledTimes(1);

    mockRequireOperational.mockResolvedValue({ ok: true, user });
    await authorizeRole('operational');
    expect(mockRequireOperational).toHaveBeenCalledTimes(1);

    const mutation = await authorizeMutation(request(), { role: 'delivery' });
    expect(mutation).toEqual({ ok: true, user });
    expect(mockRequireDelivery).toHaveBeenCalledTimes(2);
  });

  it('validates UUID path params and plain JSON objects', () => {
    expect(parseUuidParam(user.id, 'Invalid ID')).toBe(user.id);
    expect(() => parseUuidParam('not-a-uuid', 'Invalid ID')).toThrow();
    expect(isPlainJsonObject({ a: 1 })).toBe(true);
    expect(isPlainJsonObject(null)).toBe(false);
    expect(isPlainJsonObject([])).toBe(false);
    expect(isPlainJsonObject('x')).toBe(false);
  });

  it('maps malformed JSON and schema failures to 400 envelopes', async () => {
    const malformed = await parseJsonRequest(request('not-json'), z.object({ name: z.string() }));
    expect(malformed.ok).toBe(false);
    if (!malformed.ok) {
      expect(malformed.response.status).toBe(400);
      expect((await malformed.response.json()).error).toEqual({
        code: ERROR_CODES.VALIDATION_ERROR,
        message: 'Malformed JSON body',
      });
    }

    const schema = z.object({
      name: z.string().refine(() => false, { message: 'Name is required' }),
    });
    const invalid = await parseJsonRequest(request(JSON.stringify({ name: 'x' })), schema);
    expect(invalid.ok).toBe(false);
    if (!invalid.ok) {
      expect(invalid.response.status).toBe(400);
      expect((await invalid.response.json()).error.message).toBe('Name is required');
    }

    const custom = await parseJsonRequest(request(JSON.stringify({ name: 'x' })), schema, {
      validationMessage: 'Invalid input',
    });
    expect(custom.ok).toBe(false);
    if (!custom.ok) {
      expect((await custom.response.json()).error.message).toBe('Invalid input');
    }

    const valid = await parseJsonRequest(
      request(JSON.stringify({ name: 'x' })),
      z.object({ name: z.string() })
    );
    expect(valid).toEqual({ ok: true, data: { name: 'x' } });
  });

  it('preserves explicit JSON null only when allowNull is requested', async () => {
    const strict = await readJsonBody(request('null'));
    expect(strict.ok).toBe(false);
    if (!strict.ok) expect(strict.response.status).toBe(400);

    const raw = await readJsonBody(request('null'), { allowNull: true });
    expect(raw).toEqual({ ok: true, body: null });
  });

  it('parses schemas without throwing', () => {
    const parsed = parseSchema(z.object({ active: z.boolean() }), { active: true });
    expect(parsed).toEqual({ ok: true, data: { active: true } });
  });

  it('maps route errors: Zod 400, mapped domain error, then logged generic 500', async () => {
    const zod = routeError(new z.ZodError([]), {
      scope: 'test',
      logMessage: 'should not log',
      fallbackMessage: 'Fallback',
      zodMessage: 'Invalid input',
    });
    expect(zod.status).toBe(400);
    expect((await zod.json()).error).toEqual({
      code: ERROR_CODES.VALIDATION_ERROR,
      message: 'Invalid input',
    });

    const domain = routeError(new Error('domain'), {
      scope: 'test',
      logMessage: 'mapped',
      fallbackMessage: 'Fallback',
      map: () =>
        apiError(ERROR_CODES.NOT_FOUND, 'Not found', {
          status: 404,
        }),
    });
    expect(domain.status).toBe(404);
    expect((await domain.json()).error.code).toBe(ERROR_CODES.NOT_FOUND);

    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const generic = routeError(new Error('secret database detail'), {
      scope: 'test',
      logMessage: 'Operation failed',
      fallbackMessage: 'Failed safely',
      meta: { productId: 7 },
      status: 503,
    });
    expect(generic.status).toBe(503);
    expect((await generic.json()).error).toEqual({
      code: ERROR_CODES.INTERNAL_ERROR,
      message: 'Failed safely',
    });
    expect(errorSpy).toHaveBeenCalledWith('[test] Operation failed', {
      productId: 7,
      errorName: 'Error',
    });
    expect(JSON.stringify(errorSpy.mock.calls[0])).not.toContain('secret database detail');
    errorSpy.mockRestore();
  });

  it('keeps catch-all routes at their generic status for unexpected Zod errors', async () => {
    const response = routeError(new z.ZodError([]), {
      scope: 'test',
      logMessage: 'Read failed',
      fallbackMessage: 'Failed to read',
      status: 503,
      mapZod: false,
    });
    expect(response.status).toBe(503);
    expect((await response.json()).error).toEqual({
      code: ERROR_CODES.INTERNAL_ERROR,
      message: 'Failed to read',
    });
  });
});
