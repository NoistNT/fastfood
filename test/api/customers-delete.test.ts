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
  db: { update: vi.fn() },
}));

import { POST as deleteCustomer } from '@/app/api/customers/[id]/delete/route';
import { requireAdmin } from '@/lib/auth/guards';
import { getCSRFTokenFromRequest, verifyCSRFToken } from '@/lib/csrf';
import { apiSuccess, apiError } from '@/lib/api-response';
import { db } from '@/db/drizzle';

const mockRequireAdmin = vi.mocked(requireAdmin);
const mockGetCSRF = vi.mocked(getCSRFTokenFromRequest);
const mockVerifyCSRF = vi.mocked(verifyCSRFToken);
const mockApiSuccess = vi.mocked(apiSuccess);
const mockApiError = vi.mocked(apiError);
const mockDb = vi.mocked(db);

const CUSTOMER_ID = '550e8400-e29b-41d4-a716-446655440001';

describe('POST /api/customers/[id]/delete', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockApiSuccess.mockImplementation((data, options) =>
      NextResponse.json(
        { success: true, data, meta: { timestamp: new Date().toISOString() } },
        { status: options?.status ?? 200 }
      )
    );
    mockApiError.mockImplementation((code, message, options) =>
      NextResponse.json(
        { success: false, error: { code, message }, meta: { timestamp: new Date().toISOString() } },
        { status: options?.status ?? 500 }
      )
    );
    mockRequireAdmin.mockResolvedValue({ ok: true, user: { id: 'admin-1' } } as never);
    mockGetCSRF.mockResolvedValue('token');
    mockVerifyCSRF.mockResolvedValue(true);
    mockDb.update.mockReturnValue({
      set: vi.fn().mockReturnValue({
        where: vi.fn().mockReturnValue({
          returning: vi.fn().mockResolvedValue([{ id: CUSTOMER_ID }]),
        }),
      }),
    } as never);
  });

  const request = () =>
    new NextRequest(`http://localhost:3000/api/customers/${CUSTOMER_ID}/delete`, {
      method: 'POST',
    });

  it('soft deletes a customer', async () => {
    const response = await deleteCustomer(request(), {
      params: Promise.resolve({ id: CUSTOMER_ID }),
    });

    expect(response.status).toBe(200);
    expect((await response.json()).success).toBe(true);
    expect(mockDb.update).toHaveBeenCalledTimes(1);
  });

  it('returns 401 without a session', async () => {
    mockRequireAdmin.mockResolvedValue({ ok: false, reason: 'unauthorized' });

    const response = await deleteCustomer(request(), {
      params: Promise.resolve({ id: CUSTOMER_ID }),
    });

    expect(response.status).toBe(401);
  });

  it('returns 403 for non-admin roles', async () => {
    mockRequireAdmin.mockResolvedValue({ ok: false, reason: 'forbidden' });

    const response = await deleteCustomer(request(), {
      params: Promise.resolve({ id: CUSTOMER_ID }),
    });

    expect(response.status).toBe(403);
  });

  it('returns 403 for an invalid CSRF token', async () => {
    mockVerifyCSRF.mockResolvedValue(false);

    const response = await deleteCustomer(request(), {
      params: Promise.resolve({ id: CUSTOMER_ID }),
    });

    expect(response.status).toBe(403);
  });

  it('returns 400 for a malformed customer id', async () => {
    const response = await deleteCustomer(request(), {
      params: Promise.resolve({ id: 'not-a-uuid' }),
    });

    expect(response.status).toBe(400);
  });

  it('returns 404 when the customer is missing or already deleted', async () => {
    mockDb.update.mockReturnValue({
      set: vi.fn().mockReturnValue({
        where: vi.fn().mockReturnValue({
          returning: vi.fn().mockResolvedValue([]),
        }),
      }),
    } as never);

    const response = await deleteCustomer(request(), {
      params: Promise.resolve({ id: CUSTOMER_ID }),
    });

    expect(response.status).toBe(404);
  });
});
