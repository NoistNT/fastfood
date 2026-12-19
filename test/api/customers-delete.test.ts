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
vi.mock('@/modules/customers/customers', () => ({
  archiveCustomer: vi.fn(),
}));

import { POST as deleteCustomer } from '@/app/api/customers/[id]/delete/route';
import { requireAdmin } from '@/lib/auth/guards';
import { getCSRFTokenFromRequest, verifyCSRFToken } from '@/lib/csrf';
import { apiSuccess, apiError } from '@/lib/api-response';
import { archiveCustomer } from '@/modules/customers/customers';

const mockRequireAdmin = vi.mocked(requireAdmin);
const mockGetCSRF = vi.mocked(getCSRFTokenFromRequest);
const mockVerifyCSRF = vi.mocked(verifyCSRFToken);
const mockApiSuccess = vi.mocked(apiSuccess);
const mockApiError = vi.mocked(apiError);
const mockArchiveCustomer = vi.mocked(archiveCustomer);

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
    mockArchiveCustomer.mockResolvedValue(true);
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
    expect(mockArchiveCustomer).toHaveBeenCalledWith(CUSTOMER_ID);
  });

  it('returns 401 without a session', async () => {
    mockRequireAdmin.mockResolvedValue({ ok: false, reason: 'unauthorized' });

    const response = await deleteCustomer(request(), {
      params: Promise.resolve({ id: CUSTOMER_ID }),
    });

    expect(response.status).toBe(401);
    expect(mockArchiveCustomer).not.toHaveBeenCalled();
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
    expect(mockArchiveCustomer).not.toHaveBeenCalled();
  });

  it('returns 400 for a malformed customer id', async () => {
    const response = await deleteCustomer(request(), {
      params: Promise.resolve({ id: 'not-a-uuid' }),
    });

    expect(response.status).toBe(400);
    expect(mockArchiveCustomer).not.toHaveBeenCalled();
  });

  it('returns 404 when the customer is missing or already deleted', async () => {
    mockArchiveCustomer.mockResolvedValue(false);

    const response = await deleteCustomer(request(), {
      params: Promise.resolve({ id: CUSTOMER_ID }),
    });

    expect(response.status).toBe(404);
  });

  it('returns a generic 500 when the delete fails', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    mockArchiveCustomer.mockRejectedValue(new Error('db down'));

    const response = await deleteCustomer(request(), {
      params: Promise.resolve({ id: CUSTOMER_ID }),
    });
    const body = await response.json();

    expect(response.status).toBe(500);
    expect(body.error.code).toBe('INTERNAL_ERROR');
    expect(body.error.message).toBe('Failed to delete customer');
    expect(errorSpy).toHaveBeenCalledWith(
      '[customers] Customer deletion failed',
      expect.anything()
    );
    errorSpy.mockRestore();
  });
});
