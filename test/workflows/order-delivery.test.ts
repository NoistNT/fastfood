import type { UserWithRoles } from '@/types/auth';
import type { Mock } from 'vitest';

import { revalidateTag } from 'next/cache';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/db/drizzle', () => ({
  db: {
    query: { orders: { findFirst: vi.fn() } },
    execute: vi.fn(),
    update: vi.fn(),
    select: vi.fn(),
  },
}));

vi.mock('@/lib/auth/session', () => ({
  getSession: vi.fn(),
}));

vi.mock('next-intl/server', () => ({
  getTranslations: vi.fn(() => Promise.resolve((key: string) => key)),
}));

vi.mock('next/cache', () => ({
  revalidateTag: vi.fn(),
  unstable_cache: (fn: unknown) => fn,
}));

import { db } from '@/db/drizzle';
import { sqlWalk } from '@/test/utils/sql-helpers';
import { getSession } from '@/lib/auth/session';
import {
  assignDeliveryDriver,
  markOrderDelivered,
  updateDeliveryFee,
  updatePaymentStatus,
  updateStatus,
} from '@/modules/orders/actions/actions';
import { TERMINAL_ORDER_STATUSES } from '@/modules/orders/helpers';
import {
  DELIVERY_DRIVER_REQUIRED_NEXT_STATUSES,
  DELIVERY_FEE_REQUIRED_NEXT_STATUSES,
} from '@/modules/orders/requirements';

const dbMock = vi.mocked(db);
const findFirstMock = db.query.orders.findFirst as unknown as Mock;
const executeMock = db.execute as unknown as Mock;
const getSessionMock = vi.mocked(getSession);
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
    roles: roleNames.map((name, index) => ({ id: index + 1, name, description: null })),
  };
}

const baseOrder = {
  id: 'o1',
  customerId: 'c1',
  takenById: 'u1',
  deliveredById: null as string | null,
  subtotal: '20.00',
  deliveryFee: null as string | null,
  total: '20.00',
  status: 'preparing',
  orderType: 'delivery',
  source: 'phone',
  paymentMethod: 'cash',
  paymentStatus: 'unpaid',
  contactName: 'Ana',
  contactPhone: '5491111111111',
  deliveryAddress: 'Calle 1',
  notes: '',
  createdAt: new Date(),
  updatedAt: new Date(),
};

const returningMock = vi.fn();
const updateWhereMock = vi.fn();
const updateSetMock = vi.fn();

function mockActiveDriver(rows: unknown[]) {
  const limit = vi.fn().mockResolvedValue(rows);
  const where = vi.fn().mockReturnValue({ limit });
  const innerJoin2 = vi.fn().mockReturnValue({ where });
  const innerJoin1 = vi.fn().mockReturnValue({ innerJoin: innerJoin2 });
  const from = vi.fn().mockReturnValue({ innerJoin: innerJoin1 });
  dbMock.select.mockReturnValue({ from } as never);
}

function sqlValues(query: unknown): unknown[] {
  const values: unknown[] = [];
  const walk = (node: unknown) => {
    if (node === undefined || node === null) return;
    if (typeof node === 'string' || typeof node === 'number') {
      values.push(node);
      return;
    }
    if (Array.isArray(node)) {
      node.forEach(walk);
      return;
    }
    if (typeof node === 'object') {
      const record = node as Record<string, unknown>;
      if ('queryChunks' in record) walk(record.queryChunks);
      if ('value' in record) walk(record.value);
    }
  };
  walk(query);
  return values;
}

describe('delivery order actions', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getSessionMock.mockResolvedValue(sessionWith('staff'));
    returningMock.mockResolvedValue([{ id: 'o1' }]);
    updateWhereMock.mockReturnValue({ returning: returningMock });
    updateSetMock.mockReturnValue({ where: updateWhereMock });
    dbMock.update.mockReturnValue({ set: updateSetMock } as never);
    executeMock.mockResolvedValue({ rows: [{ order_id: 'o1' }] });
    mockActiveDriver([{ id: 'd1' }]);
  });

  it('blocks marking a delivery order ready while delivery fee is not set', async () => {
    findFirstMock.mockResolvedValue(baseOrder);

    await expect(updateStatus('o1', 'ready')).rejects.toThrow('deliveryFeeRequired');
    expect(executeMock).not.toHaveBeenCalled();
  });

  it('allows marking delivery ready when an explicit zero fee is set', async () => {
    findFirstMock.mockResolvedValue({
      ...baseOrder,
      deliveryFee: '0.00',
    });

    await expect(updateStatus('o1', 'ready')).resolves.toEqual({ success: true });
    expect(executeMock).toHaveBeenCalledTimes(1);
    expect(sqlValues(executeMock.mock.calls[0][0])).toEqual(
      expect.arrayContaining(['ready', 'o1', 'u1'])
    );
    expect(revalidateTagMock).toHaveBeenCalledWith('orders', { expire: 0 });
  });

  it('requires a delivery driver before completing a delivery order', async () => {
    findFirstMock.mockResolvedValue({
      ...baseOrder,
      status: 'ready',
      deliveryFee: '3.00',
      total: '23.00',
    });

    await expect(updateStatus('o1', 'completed')).rejects.toThrow('deliveryDriverRequired');
    expect(executeMock).not.toHaveBeenCalled();
  });

  it('rejects completion when the assigned driver is no longer active', async () => {
    findFirstMock.mockResolvedValue({
      ...baseOrder,
      status: 'ready',
      deliveryFee: '3.00',
      total: '23.00',
      deliveredById: 'd1',
    });
    mockActiveDriver([]);

    await expect(updateStatus('o1', 'completed')).rejects.toThrow('deliveryDriverInvalid');
    expect(executeMock).not.toHaveBeenCalled();
  });

  it('records the operational actor when completing an assigned delivery', async () => {
    findFirstMock.mockResolvedValue({
      ...baseOrder,
      status: 'ready',
      deliveryFee: '3.00',
      total: '23.00',
      deliveredById: 'd1',
    });
    mockActiveDriver([{ id: 'd1' }]);

    await expect(updateStatus('o1', 'completed')).resolves.toEqual({ success: true });
    const completionValues = sqlValues(executeMock.mock.calls[0][0]);
    expect(completionValues).toEqual(
      expect.arrayContaining([
        'completed',
        'o1',
        'u1',
        'delivery',
        ...DELIVERY_FEE_REQUIRED_NEXT_STATUSES,
        ...DELIVERY_DRIVER_REQUIRED_NEXT_STATUSES,
      ])
    );
    const completionSql = sqlWalk(executeMock.mock.calls[0][0]).text;
    expect(completionSql).toContain('EXISTS');
    expect(completionSql).toContain('deleted_at');
    expect(completionSql).toContain('roles');
    expect(completionSql).toContain('delivery_fee');
    expect(revalidateTagMock).toHaveBeenCalledWith('orders', { expire: 0 });
  });

  it('reports an invalid transition when the atomic update matches no row', async () => {
    findFirstMock.mockResolvedValue({ ...baseOrder, deliveryFee: '0.00' });
    executeMock.mockResolvedValueOnce({ rows: [] });

    await expect(updateStatus('o1', 'ready')).rejects.toThrow('invalidTransition');
  });

  it('rejects assigning a driver that is not an active delivery account', async () => {
    findFirstMock.mockResolvedValue(baseOrder);
    mockActiveDriver([]);

    await expect(assignDeliveryDriver('o1', 'missing')).rejects.toThrow('deliveryDriverInvalid');
    expect(executeMock).not.toHaveBeenCalled();
  });

  it('assigns and clears a valid delivery driver while the order is open', async () => {
    findFirstMock.mockResolvedValue(baseOrder);
    mockActiveDriver([{ id: 'd1' }]);

    await expect(assignDeliveryDriver('o1', 'd1')).resolves.toEqual({ success: true });
    expect(sqlValues(executeMock.mock.calls[0][0])).toEqual(
      expect.arrayContaining(['d1', 'o1', ...TERMINAL_ORDER_STATUSES])
    );

    await expect(assignDeliveryDriver('o1', null)).resolves.toEqual({ success: true });
    expect(revalidateTagMock).toHaveBeenCalledWith('orders', { expire: 0 });
  });

  it('rejects assignment changes on terminal orders', async () => {
    findFirstMock.mockResolvedValue({
      ...baseOrder,
      status: 'completed',
      deliveryFee: '3.00',
      deliveredById: 'd1',
    });

    await expect(assignDeliveryDriver('o1', null)).rejects.toThrow('assignmentLocked');
  });

  it('lets a delivery driver mark only their own ready order delivered', async () => {
    getSessionMock.mockResolvedValue(sessionWith('delivery'));
    mockActiveDriver([{ id: 'u1' }]);
    findFirstMock.mockResolvedValue({
      ...baseOrder,
      status: 'ready',
      deliveryFee: '3.00',
      total: '23.00',
      deliveredById: 'other-driver',
    });

    await expect(markOrderDelivered('o1')).rejects.toThrow('notAssignedToDriver');
    expect(executeMock).not.toHaveBeenCalled();
  });

  it('rejects delivery completion from non-delivery or staff accounts', async () => {
    getSessionMock.mockResolvedValue(sessionWith('staff'));
    findFirstMock.mockResolvedValue({
      ...baseOrder,
      status: 'ready',
      deliveryFee: '3.00',
      deliveredById: 'u1',
    });

    await expect(markOrderDelivered('o1')).rejects.toThrow('unauthorized');
  });

  it('rejects a deactivated delivery driver with a live session cookie', async () => {
    getSessionMock.mockResolvedValue(sessionWith('delivery'));
    mockActiveDriver([]);
    findFirstMock.mockResolvedValue({
      ...baseOrder,
      status: 'ready',
      deliveryFee: '3.00',
      deliveredById: 'u1',
    });

    await expect(markOrderDelivered('o1')).rejects.toThrow('unauthorized');
    expect(executeMock).not.toHaveBeenCalled();
  });

  it('marks the driver’s assigned ready order completed with their actor id', async () => {
    getSessionMock.mockResolvedValue(sessionWith('delivery'));
    mockActiveDriver([{ id: 'u1' }]);
    findFirstMock.mockResolvedValue({
      ...baseOrder,
      status: 'ready',
      deliveryFee: '3.00',
      total: '23.00',
      deliveredById: 'u1',
    });

    await expect(markOrderDelivered('o1')).resolves.toEqual({ success: true });
    expect(sqlValues(executeMock.mock.calls[0][0])).toEqual(
      expect.arrayContaining(['completed', 'o1', 'u1', 'delivery'])
    );
    const deliverySql = sqlWalk(executeMock.mock.calls[0][0]).text;
    expect(deliverySql).toContain('EXISTS');
    expect(deliverySql).toContain('deleted_at');
    expect(deliverySql).toContain('roles');
    expect(revalidateTagMock).toHaveBeenCalledWith('orders', { expire: 0 });
  });

  it('updates delivery fee and returns recalculated total for open delivery orders', async () => {
    findFirstMock.mockResolvedValue(baseOrder);

    await expect(updateDeliveryFee('o1', '3.50')).resolves.toEqual({
      success: true,
      deliveryFee: '3.50',
      total: '23.50',
    });
    expect(updateSetMock).toHaveBeenCalledWith(
      expect.objectContaining({ deliveryFee: '3.50', total: '23.50' })
    );
  });

  it('normalizes a delivery fee to two decimals when updating an order', async () => {
    findFirstMock.mockResolvedValue(baseOrder);

    await expect(updateDeliveryFee('o1', '3.5')).resolves.toEqual({
      success: true,
      deliveryFee: '3.50',
      total: '23.50',
    });
    expect(updateSetMock).toHaveBeenCalledWith(
      expect.objectContaining({ deliveryFee: '3.50', total: '23.50' })
    );
  });

  it('rejects a delivery fee whose total would overflow the column bound', async () => {
    findFirstMock.mockResolvedValue({ ...baseOrder, subtotal: '99999999.99' });

    await expect(updateDeliveryFee('o1', '1.00')).rejects.toThrow('invalidDeliveryFee');
    expect(dbMock.update).not.toHaveBeenCalled();
  });

  it('rejects clearing the delivery fee once the order is ready', async () => {
    findFirstMock.mockResolvedValue({
      ...baseOrder,
      status: 'ready',
      deliveryFee: '3.00',
    });

    await expect(updateDeliveryFee('o1', null)).rejects.toThrow('deliveryFeeRequired');
    expect(dbMock.update).not.toHaveBeenCalled();
  });

  it('rejects oversized delivery fees before hitting the database', async () => {
    findFirstMock.mockResolvedValue(baseOrder);

    await expect(updateDeliveryFee('o1', '999999999.99')).rejects.toThrow('invalidDeliveryFee');
    expect(dbMock.update).not.toHaveBeenCalled();
  });

  it('locks delivery fee edits after completion', async () => {
    findFirstMock.mockResolvedValue({
      ...baseOrder,
      status: 'completed',
      deliveryFee: '3.00',
    });

    await expect(updateDeliveryFee('o1', '5.00')).rejects.toThrow('deliveryFeeLocked');
  });

  it('records the payment history actor atomically', async () => {
    await expect(updatePaymentStatus('o1', 'paid')).resolves.toEqual({ success: true });
    expect(sqlValues(executeMock.mock.calls[0][0])).toEqual(
      expect.arrayContaining(['paid', 'o1', 'u1'])
    );
    expect(revalidateTagMock).toHaveBeenCalledWith('orders', { expire: 0 });
  });

  it('returns orderNotFound when the payment update matches no row', async () => {
    executeMock.mockResolvedValueOnce({ rows: [] });

    await expect(updatePaymentStatus('missing', 'paid')).rejects.toThrow('orderNotFound');
  });
});
