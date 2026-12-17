import { describe, expect, it, vi, beforeEach } from 'vitest';
import { NextRequest, NextResponse } from 'next/server';

vi.mock('@/lib/auth/guards', () => ({
  requireAdmin: vi.fn(),
}));
vi.mock('@/lib/csrf', () => ({
  getCSRFTokenFromRequest: vi.fn(),
  verifyCSRFToken: vi.fn(),
}));
vi.mock('@/lib/api-response');
vi.mock('@/db/drizzle', () => ({
  db: {
    select: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
  },
}));

import { PATCH, DELETE } from '@/app/api/ingredients/[id]/route';
import { requireAdmin } from '@/lib/auth/guards';
import { getCSRFTokenFromRequest, verifyCSRFToken } from '@/lib/csrf';
import { apiSuccess, apiError } from '@/lib/api-response';
import { db } from '@/db/drizzle';

const mockRequireAdmin = vi.mocked(requireAdmin);
const mockGetCSRFToken = vi.mocked(getCSRFTokenFromRequest);
const mockVerifyCSRFToken = vi.mocked(verifyCSRFToken);
const mockApiSuccess = vi.mocked(apiSuccess);
const mockApiError = vi.mocked(apiError);
const mockDb = vi.mocked(db);

const params = { params: Promise.resolve({ id: '1' }) };

function request(method: 'PATCH' | 'DELETE', body?: unknown) {
  return new NextRequest('http://localhost:3000/api/ingredients/1', {
    method,
    headers: { 'x-csrf-token': 'token' },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
}

describe('/api/ingredients/[id]', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockApiSuccess.mockImplementation((data) =>
      NextResponse.json({ success: true, data }, { status: 200 })
    );
    mockApiError.mockImplementation((code, message, options) =>
      NextResponse.json(
        { success: false, error: { code, message } },
        { status: options?.status ?? 500 }
      )
    );
    mockRequireAdmin.mockResolvedValue({ ok: true, user: { id: 'admin-1' } } as never);
    mockGetCSRFToken.mockResolvedValue('token');
    mockVerifyCSRFToken.mockResolvedValue(true);
    mockDb.update.mockReturnValue({
      set: vi.fn().mockReturnValue({
        where: vi.fn().mockResolvedValue(undefined),
      }),
    } as never);
    mockDb.delete.mockReturnValue({
      where: vi.fn().mockResolvedValue(undefined),
    } as never);
  });

  it('updates ingredient and inventory threshold for an admin', async () => {
    const response = await PATCH(
      request('PATCH', { name: 'Flour', unit: 'kg', price: '2.50', minThreshold: 8 }),
      params
    );

    expect(response.status).toBe(200);
    expect(mockDb.update).toHaveBeenCalledTimes(2);
  });

  it('rejects invalid ids and non-admin callers', async () => {
    mockRequireAdmin.mockResolvedValue({ ok: false, reason: 'forbidden' });
    const denied = await PATCH(request('PATCH', {}), params);
    expect(denied.status).toBe(403);

    mockRequireAdmin.mockResolvedValue({ ok: true, user: { id: 'admin-1' } } as never);
    const invalid = await PATCH(request('PATCH', {}), {
      params: Promise.resolve({ id: 'abc' }),
    });
    expect(invalid.status).toBe(400);
  });

  it('blocks deleting an ingredient linked to a product', async () => {
    mockDb.select.mockReturnValue({
      from: vi.fn().mockReturnValue({
        where: vi.fn().mockReturnValue({
          limit: vi.fn().mockResolvedValue([{ productId: 1 }]),
        }),
      }),
    } as never);

    const response = await DELETE(request('DELETE'), params);
    expect(response.status).toBe(400);
    expect(mockDb.delete).not.toHaveBeenCalled();
  });

  it('deletes an unlinked ingredient', async () => {
    mockDb.select.mockReturnValue({
      from: vi.fn().mockReturnValue({
        where: vi.fn().mockReturnValue({
          limit: vi.fn().mockResolvedValue([]),
        }),
      }),
    } as never);

    const response = await DELETE(request('DELETE'), params);
    expect(response.status).toBe(200);
    expect(mockDb.delete).toHaveBeenCalledTimes(1);
  });
});
