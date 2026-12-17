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

vi.mock('@/lib/inventory-management', () => ({
  deductInventoryForOrder: vi.fn(),
}));

vi.mock('@/modules/orders/actions/intake', () => ({
  createIntakeOrder: vi.fn(),
}));

vi.mock('next/cache', () => ({
  revalidateTag: vi.fn(),
}));

import { revalidateTag } from 'next/cache';

import { getSession } from '@/lib/auth/session';
import { getCSRFTokenFromRequest, verifyCSRFToken } from '@/lib/csrf';
import { deductInventoryForOrder } from '@/lib/inventory-management';
import { createIntakeOrder } from '@/modules/orders/actions/intake';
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
    phoneNumber: null,
    lastLoginAt: null,
    deletedAt: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    roles: roleNames.map((name) => ({ id: 1, name, description: null })),
  };
}

const createdResult = {
  id: 'o1',
  userId: 'p1',
  total: '25.00',
  status: 'pending' as const,
  orderType: 'pickup' as const,
  source: 'phone' as const,
  paymentMethod: 'cash' as const,
  paymentStatus: 'unpaid' as const,
};

function validBody(overrides: Record<string, unknown> = {}) {
  return {
    person: { name: 'Ana', phoneNumber: '+54 9 11 2345-6789' },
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
    deductInventoryMock.mockResolvedValue({ shortfalls: [] });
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

  it('requires an address for delivery orders', async () => {
    getSessionMock.mockResolvedValue(sessionWith('staff'));
    const response = await POST(
      requestWith(validBody({ orderType: 'delivery', deliveryAddress: null }))
    );

    expect(response.status).toBe(400);
    expect(createIntakeOrderMock).not.toHaveBeenCalled();
  });

  it('creates the order and applies inventory best-effort', async () => {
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
      source: 'phone',
      paymentStatus: 'unpaid',
    });
    expect(createIntakeOrderMock).toHaveBeenCalledWith(
      expect.objectContaining({
        person: { name: 'Ana', phoneNumber: '+54 9 11 2345-6789' },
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

  it('still answers 201 when inventory bookkeeping explodes', async () => {
    getSessionMock.mockResolvedValue(sessionWith('admin'));
    createIntakeOrderMock.mockResolvedValue(createdResult);
    deductInventoryMock.mockRejectedValue(new Error('inventory down'));

    const response = await POST(requestWith(validBody()));

    expect(response.status).toBe(201);
  });

  it('still answers 201 when the atomic deduction reports shortfalls', async () => {
    getSessionMock.mockResolvedValue(sessionWith('staff'));
    createIntakeOrderMock.mockResolvedValue(createdResult);
    deductInventoryMock.mockResolvedValue({
      shortfalls: [{ ingredientId: 7, requested: 2, available: 0 }],
    });

    const response = await POST(requestWith(validBody()));

    expect(response.status).toBe(201);
    expect(deductInventoryMock).toHaveBeenCalledWith(createdResult.id);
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

  it('maps intake failures to an internal error envelope', async () => {
    getSessionMock.mockResolvedValue(sessionWith('admin'));
    createIntakeOrderMock.mockRejectedValue(new Error('Invalid product IDs: 9'));

    const response = await POST(requestWith(validBody()));

    expect(response.status).toBe(500);
    expect((await response.json()).error.code).toBe('INTERNAL_ERROR');
  });
});
