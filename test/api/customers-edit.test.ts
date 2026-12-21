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
  return { DuplicateCustomerPhoneError, updateCustomer: vi.fn() };
});

import { POST as editCustomerRoute } from '@/app/api/customers/[id]/edit/route';
import { requireAdmin } from '@/lib/auth/guards';
import { getCSRFTokenFromRequest, verifyCSRFToken } from '@/lib/csrf';
import { updateCustomer, DuplicateCustomerPhoneError } from '@/modules/customers/customers';
import { CustomerAddressNotFoundError } from '@/modules/customers/addresses';
import { apiSuccess, apiError } from '@/lib/api-response';

const mockRequireAdmin = vi.mocked(requireAdmin);
const mockGetCSRFToken = vi.mocked(getCSRFTokenFromRequest);
const mockVerifyCSRFToken = vi.mocked(verifyCSRFToken);
const mockUpdateCustomer = vi.mocked(updateCustomer);
const mockApiSuccess = vi.mocked(apiSuccess);
const mockApiError = vi.mocked(apiError);

const CUSTOMER_ID = '550e8400-e29b-41d4-a716-446655440001';

function postRequest(id: string, body: unknown) {
  return new NextRequest(`http://localhost:3000/api/customers/${id}/edit`, {
    method: 'POST',
    body: JSON.stringify(body),
  });
}

describe('POST /api/customers/[id]/edit', () => {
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

    const response = await editCustomerRoute(postRequest(CUSTOMER_ID, { name: 'Ana' }), {
      params: Promise.resolve({ id: CUSTOMER_ID }),
    });

    expect(response.status).toBe(401);
    expect(mockUpdateCustomer).not.toHaveBeenCalled();
  });

  it('returns 403 for non-admin roles', async () => {
    mockRequireAdmin.mockResolvedValue({ ok: false, reason: 'forbidden' });

    const response = await editCustomerRoute(postRequest(CUSTOMER_ID, { name: 'Ana' }), {
      params: Promise.resolve({ id: CUSTOMER_ID }),
    });

    expect(response.status).toBe(403);
  });

  it('returns 403 for an invalid CSRF token', async () => {
    mockVerifyCSRFToken.mockResolvedValue(false);

    const response = await editCustomerRoute(postRequest(CUSTOMER_ID, { name: 'Ana' }), {
      params: Promise.resolve({ id: CUSTOMER_ID }),
    });

    expect(response.status).toBe(403);
  });

  it('returns 400 for a malformed customer id', async () => {
    const response = await editCustomerRoute(postRequest('not-a-uuid', { name: 'Ana' }), {
      params: Promise.resolve({ id: 'not-a-uuid' }),
    });

    expect(response.status).toBe(400);
    expect((await response.json()).error.code).toBe('VALIDATION_ERROR');
  });

  it('returns 400 when no fields are provided', async () => {
    const response = await editCustomerRoute(postRequest(CUSTOMER_ID, {}), {
      params: Promise.resolve({ id: CUSTOMER_ID }),
    });

    expect(response.status).toBe(400);
    expect(mockUpdateCustomer).not.toHaveBeenCalled();
  });

  it('clears the optional phone sent as a blank string', async () => {
    const updated = {
      id: CUSTOMER_ID,
      name: 'Ana',
      phoneNumber: null,
      addresses: [],
    };
    mockUpdateCustomer.mockResolvedValue(updated);

    const response = await editCustomerRoute(
      postRequest(CUSTOMER_ID, { name: 'Ana', phoneNumber: '' }),
      { params: Promise.resolve({ id: CUSTOMER_ID }) }
    );
    const result = await response.json();

    expect(response.status).toBe(200);
    expect(mockUpdateCustomer).toHaveBeenCalledWith(CUSTOMER_ID, {
      name: 'Ana',
      phoneNumber: null,
    });
    expect(result.data).toEqual({ customer: updated });
  });

  it('validates and passes saved address updates for reconciliation', async () => {
    const addressId = '550e8400-e29b-41d4-a716-446655440099';
    const updated = {
      id: CUSTOMER_ID,
      name: 'Ana',
      phoneNumber: null,
      addresses: [
        {
          id: addressId,
          address: 'Calle 2',
          directions: 'Timbre 3',
          isDefault: true,
        },
      ],
    };
    mockUpdateCustomer.mockResolvedValue(updated);

    const response = await editCustomerRoute(
      postRequest(CUSTOMER_ID, {
        addresses: [
          { id: addressId, address: ' Calle 2 ', directions: ' Timbre 3 ', isDefault: true },
        ],
      }),
      { params: Promise.resolve({ id: CUSTOMER_ID }) }
    );
    const result = await response.json();

    expect(response.status).toBe(200);
    expect(mockUpdateCustomer).toHaveBeenCalledWith(CUSTOMER_ID, {
      addresses: [{ id: addressId, address: 'Calle 2', directions: 'Timbre 3', isDefault: true }],
    });
    expect(result.data).toEqual({ customer: updated });
  });

  it('rejects malformed saved address payloads', async () => {
    for (const body of [
      { addresses: [{ id: 'not-a-uuid', address: 'Calle 1' }] },
      {
        addresses: [
          { address: 'Calle 1', isDefault: true },
          { address: 'Calle 2', isDefault: true },
        ],
      },
      { addresses: [{ address: '  ' }] },
    ]) {
      const response = await editCustomerRoute(postRequest(CUSTOMER_ID, body), {
        params: Promise.resolve({ id: CUSTOMER_ID }),
      });
      expect(response.status).toBe(400);
      expect(mockUpdateCustomer).not.toHaveBeenCalled();
    }
  });

  it('maps a foreign saved address id to a validation error', async () => {
    mockUpdateCustomer.mockRejectedValue(new CustomerAddressNotFoundError('missing'));
    const response = await editCustomerRoute(
      postRequest(CUSTOMER_ID, {
        addresses: [
          {
            id: '550e8400-e29b-41d4-a716-446655440099',
            address: 'Calle 1',
          },
        ],
      }),
      { params: Promise.resolve({ id: CUSTOMER_ID }) }
    );
    expect(response.status).toBe(400);
    expect((await response.json()).error.code).toBe('VALIDATION_ERROR');
  });

  it('returns 404 for unknown or deleted customers', async () => {
    mockUpdateCustomer.mockResolvedValue(null);

    const response = await editCustomerRoute(postRequest(CUSTOMER_ID, { name: 'Ana' }), {
      params: Promise.resolve({ id: CUSTOMER_ID }),
    });

    expect(response.status).toBe(404);
  });

  it('rejects a duplicate phone with the conflicting customer', async () => {
    const existing = {
      id: 'c-existing',
      name: 'Ana Real',
      phoneNumber: '5491111111111',
      addresses: [],
    };
    mockUpdateCustomer.mockRejectedValue(new DuplicateCustomerPhoneError(existing));

    const response = await editCustomerRoute(
      postRequest(CUSTOMER_ID, { phoneNumber: '+54 9 11 1111 1111' }),
      { params: Promise.resolve({ id: CUSTOMER_ID }) }
    );
    const result = await response.json();

    expect(response.status).toBe(400);
    expect(result.error.details).toEqual({
      existingCustomerId: 'c-existing',
      customer: existing,
    });
  });

  it('updates only the provided fields', async () => {
    const updated = {
      id: CUSTOMER_ID,
      name: 'Ana Updated',
      phoneNumber: null,
      addresses: [],
    };
    mockUpdateCustomer.mockResolvedValue(updated);

    const response = await editCustomerRoute(postRequest(CUSTOMER_ID, { name: 'Ana Updated' }), {
      params: Promise.resolve({ id: CUSTOMER_ID }),
    });

    expect(response.status).toBe(200);
    expect(mockUpdateCustomer).toHaveBeenCalledWith(CUSTOMER_ID, { name: 'Ana Updated' });
  });
});
