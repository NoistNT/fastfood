import type { UserWithRoles } from '@/types/auth';
import type { Mock } from 'vitest';

import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/db/drizzle', () => ({
  db: {
    query: { orders: { findMany: vi.fn() } },
    select: vi.fn(),
  },
}));

vi.mock('@/lib/auth/session', () => ({
  getSession: vi.fn(),
}));

import { db } from '@/db/drizzle';
import { getSession } from '@/lib/auth/session';
import { findDriverOrders, listDeliveryDrivers } from '@/modules/orders/queries';

const dbMock = vi.mocked(db);
const findManyMock = db.query.orders.findMany as unknown as Mock;
const getSessionMock = vi.mocked(getSession);

function sessionWith(...roleNames: string[]): UserWithRoles {
  return {
    id: 'd1',
    name: 'Dana',
    email: null,
    lastLoginAt: null,
    deletedAt: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    roles: roleNames.map((name, index) => ({ id: index + 1, name, description: null })),
  };
}

const orderRow = {
  id: 'o1',
  customerId: 'c1',
  takenById: 'u1',
  deliveredById: 'd1',
  subtotal: '20.00',
  deliveryFee: '3.50',
  total: '23.50',
  status: 'completed',
  orderType: 'delivery',
  source: 'phone',
  paymentMethod: 'cash',
  paymentStatus: 'paid',
  contactName: 'Jane',
  contactPhone: '5491111111111',
  deliveryAddress: 'Calle 1',
  deliveryDirections: '',
  deliveryNotes: '',
  notes: '',
  createdAt: new Date(),
  updatedAt: new Date(),
  takenBy: { id: 'u1', name: 'Bob Brown' },
  deliveredBy: { id: 'd1', name: 'Dana Driver' },
  statusHistory: [],
  paymentHistory: [],
  orderItems: [{ quantity: 2, unitPrice: '10.00', product: { id: 1, name: 'Burger' } }],
};

function mockActiveDriver(rows: unknown[]) {
  const limit = vi.fn().mockResolvedValue(rows);
  const where = vi.fn().mockReturnValue({ limit });
  const innerJoin2 = vi.fn().mockReturnValue({ where });
  const innerJoin1 = vi.fn().mockReturnValue({ innerJoin: innerJoin2 });
  const from = vi.fn().mockReturnValue({ innerJoin: innerJoin1 });
  dbMock.select.mockReturnValue({ from } as never);
}

describe('order queries', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns no driver orders for operational or anonymous sessions', async () => {
    getSessionMock.mockResolvedValue(null);
    await expect(findDriverOrders()).resolves.toEqual([]);
    getSessionMock.mockResolvedValue(sessionWith('staff'));
    await expect(findDriverOrders()).resolves.toEqual([]);
    expect(findManyMock).not.toHaveBeenCalled();
  });

  it('returns no driver orders for deactivated delivery accounts', async () => {
    getSessionMock.mockResolvedValue(sessionWith('delivery'));
    mockActiveDriver([]);

    await expect(findDriverOrders()).resolves.toEqual([]);
    expect(findManyMock).not.toHaveBeenCalled();
  });

  it('maps orders assigned to the signed-in delivery driver', async () => {
    getSessionMock.mockResolvedValue(sessionWith('delivery'));
    mockActiveDriver([{ id: 'd1' }]);
    findManyMock.mockResolvedValue([orderRow]);

    const orders = await findDriverOrders();
    expect(orders).toHaveLength(1);
    expect(orders[0].order.deliveredBy).toEqual({ id: 'd1', name: 'Dana Driver' });
    expect(orders[0].order.deliveryFee).toBe('3.50');
  });

  it('lists active delivery drivers once each', async () => {
    const orderBy = vi.fn().mockResolvedValue([
      { id: 'd1', name: 'Dana' },
      { id: 'd1', name: 'Dana' },
      { id: 'd2', name: 'Leo' },
    ]);
    const where = vi.fn().mockReturnValue({ orderBy });
    const innerJoin2 = vi.fn().mockReturnValue({ where });
    const innerJoin1 = vi.fn().mockReturnValue({ innerJoin: innerJoin2 });
    const from = vi.fn().mockReturnValue({ innerJoin: innerJoin1 });
    dbMock.select.mockReturnValue({ from } as never);

    await expect(listDeliveryDrivers()).resolves.toEqual([
      { id: 'd1', name: 'Dana' },
      { id: 'd2', name: 'Leo' },
    ]);
  });
});
