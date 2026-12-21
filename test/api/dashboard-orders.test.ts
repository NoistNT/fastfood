import type { UserWithRoles } from '@/types/auth';

import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/auth/session', () => ({
  getSession: vi.fn(),
}));

vi.mock('@/lib/csrf', () => ({
  getCSRFTokenFromRequest: vi.fn(),
  verifyCSRFToken: vi.fn(),
}));

vi.mock('@/modules/orders/writes', () => ({
  createIntakeOrder: vi.fn(),
  CustomerNotFoundError: class CustomerNotFoundError extends Error {},
  CustomerPhoneRequiredError: class CustomerPhoneRequiredError extends Error {},
  PaymentMethodRequiredError: class PaymentMethodRequiredError extends Error {},
  SavedAddressNotFoundError: class SavedAddressNotFoundError extends Error {},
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

vi.mock('next-intl/server', () => ({
  getTranslations: vi.fn(() => Promise.resolve((key: string) => key)),
}));

import { getSession } from '@/lib/auth/session';
import { getCSRFTokenFromRequest, verifyCSRFToken } from '@/lib/csrf';
import { InvalidMoneyError } from '@/lib/money';
import { DuplicateCustomerPhoneError } from '@/modules/customers/customers';
import { InvalidOrderProductError } from '@/modules/orders/pricing';
import {
  createIntakeOrder,
  CustomerPhoneRequiredError,
  SavedAddressNotFoundError,
} from '@/modules/orders/writes';
import { POST } from '@/app/api/dashboard/orders/route';

const getSessionMock = vi.mocked(getSession);
const getCSRFMock = vi.mocked(getCSRFTokenFromRequest);
const verifyCSRFPass = vi.mocked(verifyCSRFToken);
const createIntakeOrderMock = vi.mocked(createIntakeOrder);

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

  it('requires an address for delivery orders without a saved selection', async () => {
    getSessionMock.mockResolvedValue(sessionWith('staff'));
    const response = await POST(
      requestWith(validBody({ orderType: 'delivery', deliveryAddress: null }))
    );

    expect(response.status).toBe(400);
    expect(createIntakeOrderMock).not.toHaveBeenCalled();
  });

  it('accepts a saved address selection without a client address for delivery', async () => {
    getSessionMock.mockResolvedValue(sessionWith('staff'));
    createIntakeOrderMock.mockResolvedValue(createdResult);
    const savedAddressId = '550e8400-e29b-41d4-a716-446655440099';

    const response = await POST(
      requestWith(
        validBody({
          orderType: 'delivery',
          source: 'walk_in',
          savedAddressId,
          deliveryAddress: null,
          deliveryDirections: null,
          deliveryNotes: ' Call on arrival ',
          notes: ' No onions ',
        })
      )
    );

    expect(response.status).toBe(201);
    expect(createIntakeOrderMock).toHaveBeenCalledWith(
      expect.objectContaining({
        savedAddressId,
        deliveryAddress: null,
        deliveryDirections: null,
        deliveryNotes: 'Call on arrival',
        notes: 'No onions',
      })
    );
  });

  it('passes the save-address flag for delivery destinations', async () => {
    getSessionMock.mockResolvedValue(sessionWith('staff'));
    createIntakeOrderMock.mockResolvedValue(createdResult);

    const response = await POST(
      requestWith(
        validBody({
          orderType: 'delivery',
          source: 'walk_in',
          deliveryAddress: 'Calle 9',
          deliveryDirections: 'Portón azul',
          saveAddress: true,
        })
      )
    );

    expect(response.status).toBe(201);
    expect(createIntakeOrderMock).toHaveBeenCalledWith(
      expect.objectContaining({
        deliveryAddress: 'Calle 9',
        deliveryDirections: 'Portón azul',
        saveAddress: true,
      })
    );
  });

  it('accepts one-off delivery directions snapshots', async () => {
    getSessionMock.mockResolvedValue(sessionWith('staff'));
    createIntakeOrderMock.mockResolvedValue(createdResult);

    const response = await POST(
      requestWith(
        validBody({
          orderType: 'delivery',
          source: 'walk_in',
          deliveryAddress: 'Calle 9',
          deliveryDirections: 'Portón azul',
          deliveryNotes: 'Leave at door',
        })
      )
    );

    expect(response.status).toBe(201);
    expect(createIntakeOrderMock).toHaveBeenCalledWith(
      expect.objectContaining({
        deliveryAddress: 'Calle 9',
        deliveryDirections: 'Portón azul',
        deliveryNotes: 'Leave at door',
      })
    );
  });

  it('rejects saved-address selections on pickups or without an existing customer', async () => {
    getSessionMock.mockResolvedValue(sessionWith('staff'));
    const savedAddressId = '550e8400-e29b-41d4-a716-446655440099';

    for (const body of [
      validBody({ orderType: 'pickup', savedAddressId }),
      validBody({ orderType: 'pickup', saveAddress: true }),
      validBody({ orderType: 'delivery', saveAddress: 'yes' }),
      validBody({
        customerId: null,
        customer: { name: 'Beto', phoneNumber: '5491122222222' },
        orderType: 'delivery',
        savedAddressId,
      }),
      validBody({ orderType: 'delivery', savedAddressId: 'not-a-uuid' }),
    ]) {
      const response = await POST(requestWith(body));
      expect(response.status).toBe(400);
    }
    expect(createIntakeOrderMock).not.toHaveBeenCalled();
  });

  it('maps an unavailable saved address to a validation error', async () => {
    getSessionMock.mockResolvedValue(sessionWith('staff'));
    createIntakeOrderMock.mockRejectedValue(new SavedAddressNotFoundError());

    const response = await POST(
      requestWith(
        validBody({
          orderType: 'delivery',
          source: 'walk_in',
          savedAddressId: '550e8400-e29b-41d4-a716-446655440099',
        })
      )
    );

    expect(response.status).toBe(400);
    expect((await response.json()).error.code).toBe('VALIDATION_ERROR');
  });

  it('creates the order for a selected customer and returns 201', async () => {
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
            addresses: [{ address: 'Calle 2', directions: 'Timbre 2' }],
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
          addresses: [{ address: 'Calle 2', directions: 'Timbre 2' }],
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
      addresses: [],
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
