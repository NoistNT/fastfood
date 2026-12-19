import type { UserWithRoles } from '@/types/auth';

import { revalidateTag } from 'next/cache';
import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/auth/session', () => ({
  getSession: vi.fn(),
}));

vi.mock('@/lib/csrf', () => ({
  getCSRFTokenFromRequest: vi.fn(),
  verifyCSRFToken: vi.fn(),
}));

vi.mock('@/lib/inventory-management', () => ({
  deductInventoryForOrder: vi.fn(),
}));

vi.mock('@/modules/orders/actions/intake', () => ({
  createIntakeOrder: vi.fn(),
  CustomerNotFoundError: class CustomerNotFoundError extends Error {},
  CustomerPhoneRequiredError: class CustomerPhoneRequiredError extends Error {},
}));

vi.mock('@/modules/customers/customers', () => {
  class DuplicateCustomerPhoneError extends Error {
    readonly existing: unknown;
    constructor(existing: unknown) {
      super('Phone number already belongs to an existing customer');
      this.name = 'DuplicateCustomerPhoneError';
      this.existing = existing;
    }
  }
  return { DuplicateCustomerPhoneError };
});

vi.mock('next/cache', () => ({
  revalidateTag: vi.fn(),
}));

vi.mock('next-intl/server', () => ({
  getTranslations: vi.fn(() => Promise.resolve((key: string) => key)),
}));

import { getSession } from '@/lib/auth/session';
import { getCSRFTokenFromRequest, verifyCSRFToken } from '@/lib/csrf';
import { InvalidMoneyError } from '@/lib/money';
import { deductInventoryForOrder } from '@/lib/inventory-management';
import { DuplicateCustomerPhoneError } from '@/modules/customers/customers';
import { InvalidOrderProductError } from '@/modules/orders/pricing';
import { createIntakeOrder, CustomerPhoneRequiredError } from '@/modules/orders/actions/intake';
import { POST } from '@/app/api/dashboard/orders/route';

const getSessionMock = vi.mocked(getSession);
const getCSRFMock = vi.mocked(getCSRFTokenFromRequest);
const verifyCSRFPass = vi.mocked(verifyCSRFToken);
const createIntakeOrderMock = vi.mocked(createIntakeOrder);
const deductInventoryMock = vi.mocked(deductInventoryForOrder);
const revalidateTagMock = vi.mocked(revalidateTag);

function sessionWith(...roleNames: string[]): UserWithRoles {
  return {
    id: 'u1',
    name: 'Sam',
    email: null,
    lastLoginAt: null,
    deletedAt: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    roles: roleNames.map((name) => ({ id: 1, name, description: null })),
  };
}

const CUSTOMER_ID = '550e8400-e29b-41d4-a716-446655440001';

const createdResult = {
  id: 'o1',
  customerId: CUSTOMER_ID,
  subtotal: '25.00',
  deliveryFee: null,
  total: '25.00',
  status: 'pending' as const,
  orderType: 'pickup' as const,
  source: 'phone' as const,
  paymentMethod: 'cash' as const,
  paymentStatus: 'unpaid' as const,
};

function validBody(overrides: Record<string, unknown> = {}) {
  return {
    customerId: CUSTOMER_ID,
    items: [{ productId: 1, quantity: 2 }],
    ...overrides,
  };
}

function requestWith(body: unknown) {
  return new NextRequest('http://localhost:3000/api/dashboard/orders', {
    method: 'POST',
    body: JSON.stringify(body),
  });
}

describe('POST /api/dashboard/orders', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getCSRFMock.mockResolvedValue('token');
    verifyCSRFPass.mockResolvedValue(true);
    deductInventoryMock.mockResolvedValue({ applied: [], shortfalls: [] });
  });

  it('requires authentication', async () => {
    getSessionMock.mockResolvedValue(null);
    const response = await POST(requestWith(validBody()));

    expect(response.status).toBe(401);
    expect(createIntakeOrderMock).not.toHaveBeenCalled();
  });

  it('rejects civilians without operational roles', async () => {
    getSessionMock.mockResolvedValue(sessionWith('customer'));
    const response = await POST(requestWith(validBody()));

    expect(response.status).toBe(403);
    expect((await response.json()).error.code).toBe('FORBIDDEN');
  });

  it('rejects requests without a valid CSRF token', async () => {
    getSessionMock.mockResolvedValue(sessionWith('staff'));
    verifyCSRFPass.mockResolvedValue(false);
    const response = await POST(requestWith(validBody()));

    expect(response.status).toBe(403);
    expect((await response.json()).error.code).toBe('CSRF_INVALID');
  });

  it('rejects empty item lists', async () => {
    getSessionMock.mockResolvedValue(sessionWith('staff'));
    const response = await POST(requestWith(validBody({ items: [] })));

    expect(response.status).toBe(400);
    expect((await response.json()).error.code).toBe('VALIDATION_ERROR');
  });

  it('requires a selected customer or new customer details', async () => {
    getSessionMock.mockResolvedValue(sessionWith('staff'));
    const response = await POST(requestWith({ items: [{ productId: 1, quantity: 1 }] }));

    expect(response.status).toBe(400);
    expect((await response.json()).error.code).toBe('VALIDATION_ERROR');
  });

  it('rejects both customerId and customer details at once', async () => {
    getSessionMock.mockResolvedValue(sessionWith('staff'));
    const response = await POST(
      requestWith(
        validBody({
          customer: { name: 'Ana', phoneNumber: '5491111111111' },
        })
      )
    );

    expect(response.status).toBe(400);
  });

  it('requires a phone for new customers on phone/text orders and deliveries', async () => {
    getSessionMock.mockResolvedValue(sessionWith('staff'));

    for (const overrides of [
      { source: 'phone' },
      { source: 'text' },
      { source: 'walk_in', orderType: 'delivery', deliveryAddress: 'Calle 1' },
    ]) {
      const response = await POST(
        requestWith(
          validBody({
            customerId: null,
            customer: { name: 'Ana' },
            ...overrides,
          })
        )
      );
      expect(response.status).toBe(400);
    }
    expect(createIntakeOrderMock).not.toHaveBeenCalled();
  });

  it('requires an address for delivery orders', async () => {
    getSessionMock.mockResolvedValue(sessionWith('staff'));
    const response = await POST(
      requestWith(validBody({ orderType: 'delivery', deliveryAddress: null }))
    );

    expect(response.status).toBe(400);
    expect(createIntakeOrderMock).not.toHaveBeenCalled();
  });

  it('creates the order for a selected customer and applies inventory best-effort', async () => {
    getSessionMock.mockResolvedValue(sessionWith('staff'));
    createIntakeOrderMock.mockResolvedValue(createdResult);

    const response = await POST(
      requestWith(
        validBody({
          orderType: 'delivery',
          source: 'text',
          paymentMethod: 'transfer',
          paymentStatus: 'paid',
          deliveryAddress: 'Calle 1',
          notes: ' leave at door ',
        })
      )
    );
    const body = await response.json();

    expect(response.status).toBe(201);
    expect(body.data).toMatchObject({
      id: 'o1',
      customerId: CUSTOMER_ID,
      paymentStatus: 'unpaid',
    });
    expect(createIntakeOrderMock).toHaveBeenCalledWith(
      expect.objectContaining({
        customerId: CUSTOMER_ID,
        orderType: 'delivery',
        source: 'text',
        paymentMethod: 'transfer',
        paymentStatus: 'paid',
        deliveryAddress: 'Calle 1',
        notes: 'leave at door',
        takenById: 'u1',
      })
    );
    expect(deductInventoryMock).toHaveBeenCalledWith(createdResult.id);
    expect(revalidateTagMock).toHaveBeenCalledWith('orders', { expire: 0 });
  });

  it('passes new customer details for explicit inline creation', async () => {
    getSessionMock.mockResolvedValue(sessionWith('staff'));
    createIntakeOrderMock.mockResolvedValue(createdResult);

    const response = await POST(
      requestWith(
        validBody({
          customerId: null,
          customer: {
            name: 'Beto',
            phoneNumber: '+54 9 11 2222-2222',
            address: 'Calle 2',
            notes: 'Timbre 2',
          },
        })
      )
    );

    expect(response.status).toBe(201);
    expect(createIntakeOrderMock).toHaveBeenCalledWith(
      expect.objectContaining({
        customer: {
          name: 'Beto',
          phoneNumber: '+54 9 11 2222-2222',
          address: 'Calle 2',
          notes: 'Timbre 2',
        },
      })
    );
  });

  it('maps duplicate customer phone errors to a validation error with details', async () => {
    getSessionMock.mockResolvedValue(sessionWith('staff'));
    const existing = {
      id: 'c-existing',
      name: 'Ana Real',
      phoneNumber: '5491111111111',
      address: null,
      notes: null,
    };
    createIntakeOrderMock.mockRejectedValue(new DuplicateCustomerPhoneError(existing));

    const response = await POST(
      requestWith(
        validBody({
          customerId: null,
          customer: { name: 'Ana', phoneNumber: '5491111111111' },
        })
      )
    );
    const body = await response.json();

    expect(response.status).toBe(400);
    expect(body.error.details.customer).toEqual(existing);
  });

  it('maps customer phone-required errors to validation errors', async () => {
    getSessionMock.mockResolvedValue(sessionWith('staff'));
    createIntakeOrderMock.mockRejectedValue(new CustomerPhoneRequiredError());

    const response = await POST(requestWith(validBody()));

    expect(response.status).toBe(400);
    expect((await response.json()).error.code).toBe('VALIDATION_ERROR');
  });

  it('still answers 201 when inventory bookkeeping explodes and logs the order id', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    getSessionMock.mockResolvedValue(sessionWith('admin'));
    createIntakeOrderMock.mockResolvedValue(createdResult);
    deductInventoryMock.mockRejectedValue(new Error('inventory down'));

    const response = await POST(requestWith(validBody()));

    expect(response.status).toBe(201);
    expect(errorSpy).toHaveBeenCalledWith(
      '[orders] Inventory deduction failed for transcribed order',
      expect.objectContaining({ orderId: createdResult.id, errorName: 'Error' })
    );
    expect(JSON.stringify(errorSpy.mock.calls[0])).not.toContain('inventory down');
    errorSpy.mockRestore();
  });

  it('still answers 201 and logs a shortfall event when deduction reports shortfalls', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    getSessionMock.mockResolvedValue(sessionWith('staff'));
    createIntakeOrderMock.mockResolvedValue(createdResult);
    deductInventoryMock.mockResolvedValue({
      applied: [],
      shortfalls: [{ ingredientId: 7, requested: 2, available: 0 }],
    });

    const response = await POST(requestWith(validBody()));

    expect(response.status).toBe(201);
    expect(deductInventoryMock).toHaveBeenCalledWith(createdResult.id);
    expect(errorSpy).toHaveBeenCalledWith(
      '[orders] Order transcribed with insufficient inventory',
      expect.objectContaining({ orderId: createdResult.id, shortfallCount: 1 })
    );
    errorSpy.mockRestore();
  });

  it('rejects malformed JSON bodies as validation errors', async () => {
    getSessionMock.mockResolvedValue(sessionWith('staff'));

    const response = await POST(
      new NextRequest('http://localhost:3000/api/dashboard/orders', {
        method: 'POST',
        body: 'not-json',
      })
    );

    expect(response.status).toBe(400);
    expect((await response.json()).error.code).toBe('VALIDATION_ERROR');
  });

  it('maps invalid/unavailable products to a validation error', async () => {
    getSessionMock.mockResolvedValue(sessionWith('staff'));
    createIntakeOrderMock.mockRejectedValue(new InvalidOrderProductError([9]));

    const response = await POST(requestWith(validBody()));

    expect(response.status).toBe(400);
    expect((await response.json()).error.code).toBe('VALIDATION_ERROR');
  });

  it('maps money range errors to a validation error', async () => {
    getSessionMock.mockResolvedValue(sessionWith('staff'));
    createIntakeOrderMock.mockRejectedValue(new InvalidMoneyError('100000000.00'));

    const response = await POST(requestWith(validBody()));
    const body = await response.json();

    expect(response.status).toBe(400);
    expect(body.error.code).toBe('VALIDATION_ERROR');
    expect(body.error.message).toBe('invalidOrderAmount');
  });

  it('maps intake failures to an internal error envelope without exposing the cause', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    getSessionMock.mockResolvedValue(sessionWith('admin'));
    createIntakeOrderMock.mockRejectedValue(new Error('Invalid product IDs: 9'));

    const response = await POST(requestWith(validBody()));
    const body = await response.json();

    expect(response.status).toBe(500);
    expect(body.error.code).toBe('INTERNAL_ERROR');
    expect(JSON.stringify(body)).not.toContain('Invalid product IDs');
    expect(errorSpy).toHaveBeenCalledWith(
      '[orders] Order intake failed',
      expect.objectContaining({ errorName: 'Error' })
    );
    expect(JSON.stringify(errorSpy.mock.calls[0])).not.toContain('Invalid product IDs');
    errorSpy.mockRestore();
  });
});
