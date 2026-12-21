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
vi.mock('@/modules/customers/customers', () => {
  class DuplicateCustomerPhoneError extends Error {
    readonly existing: unknown;
    constructor(existing: unknown) {
      super('Phone number already belongs to an existing customer');
      this.name = 'DuplicateCustomerPhoneError';
      this.existing = existing;
    }
  }
  return { DuplicateCustomerPhoneError, createCustomer: vi.fn() };
});

import { POST as createCustomerRoute } from '@/app/api/customers/route';
import { requireAdmin } from '@/lib/auth/guards';
import { getCSRFTokenFromRequest, verifyCSRFToken } from '@/lib/csrf';
import { createCustomer, DuplicateCustomerPhoneError } from '@/modules/customers/customers';
import { apiSuccess, apiError } from '@/lib/api-response';

const mockRequireAdmin = vi.mocked(requireAdmin);
const mockGetCSRFToken = vi.mocked(getCSRFTokenFromRequest);
const mockVerifyCSRFToken = vi.mocked(verifyCSRFToken);
const mockCreateCustomer = vi.mocked(createCustomer);
const mockApiSuccess = vi.mocked(apiSuccess);
const mockApiError = vi.mocked(apiError);

function postRequest(body: unknown) {
  return new NextRequest('http://localhost:3000/api/customers', {
    method: 'POST',
    body: JSON.stringify(body),
  });
}

describe('POST /api/customers', () => {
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
        { success: false, error: { code, message, details: options?.details } },
        { status: options?.status ?? 500 }
      )
    );
    mockRequireAdmin.mockResolvedValue({ ok: true, user: { id: 'admin-1' } } as never);
    mockGetCSRFToken.mockResolvedValue('token');
    mockVerifyCSRFToken.mockResolvedValue(true);
  });

  it('returns 401 without a session', async () => {
    mockRequireAdmin.mockResolvedValue({ ok: false, reason: 'unauthorized' });

    const response = await createCustomerRoute(
      postRequest({ name: 'Ana', phoneNumber: '+54 9 11 1111 1111' })
    );

    expect(response.status).toBe(401);
    expect(mockCreateCustomer).not.toHaveBeenCalled();
  });

  it('returns 403 for non-admin roles', async () => {
    mockRequireAdmin.mockResolvedValue({ ok: false, reason: 'forbidden' });

    const response = await createCustomerRoute(
      postRequest({ name: 'Ana', phoneNumber: '+54 9 11 1111 1111' })
    );

    expect(response.status).toBe(403);
  });

  it('returns 403 for an invalid CSRF token', async () => {
    mockVerifyCSRFToken.mockResolvedValue(false);

    const response = await createCustomerRoute(postRequest({ name: 'Ana' }));

    expect(response.status).toBe(403);
    expect(mockCreateCustomer).not.toHaveBeenCalled();
  });

  it('returns 400 for a blank name', async () => {
    const response = await createCustomerRoute(postRequest({ name: '  ' }));

    expect(response.status).toBe(400);
    expect((await response.json()).error.code).toBe('VALIDATION_ERROR');
  });

  it('returns 400 for malformed JSON bodies', async () => {
    const response = await createCustomerRoute(
      new NextRequest('http://localhost:3000/api/customers', {
        method: 'POST',
        body: 'not-json',
      })
    );

    expect(response.status).toBe(400);
    expect((await response.json()).error.code).toBe('VALIDATION_ERROR');
  });

  it('creates a customer with saved addresses', async () => {
    const customer = {
      id: 'c1',
      name: 'Ana',
      phoneNumber: '5491111111111',
      addresses: [{ id: 'a1', address: 'Calle 1', directions: 'Portón verde', isDefault: true }],
    };
    mockCreateCustomer.mockResolvedValue(customer);

    const response = await createCustomerRoute(
      postRequest({
        name: 'Ana',
        phoneNumber: '+54 9 11 1111 1111',
        addresses: [{ address: ' Calle 1 ', directions: ' Portón verde ' }],
      })
    );
    const result = await response.json();

    expect(response.status).toBe(201);
    expect(mockCreateCustomer).toHaveBeenCalledWith({
      name: 'Ana',
      phoneNumber: '+54 9 11 1111 1111',
      addresses: [{ address: 'Calle 1', directions: 'Portón verde' }],
    });
    expect(result.data).toEqual({ customer });
  });

  it('rejects multiple usual saved addresses and blank addresses', async () => {
    for (const addresses of [
      [
        { address: 'Calle 1', isDefault: true },
        { address: 'Calle 2', isDefault: true },
      ],
      [{ address: '   ' }],
    ]) {
      const response = await createCustomerRoute(postRequest({ name: 'Ana', addresses }));
      expect(response.status).toBe(400);
      expect(mockCreateCustomer).not.toHaveBeenCalled();
    }
  });

  it('rejects a duplicate phone with the existing customer details', async () => {
    const existing = {
      id: 'c-existing',
      name: 'Ana Real',
      phoneNumber: '5491111111111',
      addresses: [],
    };
    mockCreateCustomer.mockRejectedValue(new DuplicateCustomerPhoneError(existing));

    const response = await createCustomerRoute(
      postRequest({ name: 'Ana Dupe', phoneNumber: '+54 9 11 1111 1111' })
    );
    const result = await response.json();

    expect(response.status).toBe(400);
    expect(result.error.details).toEqual({
      existingCustomerId: 'c-existing',
      customer: existing,
    });
  });
});
