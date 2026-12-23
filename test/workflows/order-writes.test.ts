import type { Mock } from 'vitest';

import { revalidateTag } from 'next/cache';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/db/drizzle', () => ({
  db: {
    query: { orders: { findFirst: vi.fn() } },
    execute: vi.fn(),
    update: vi.fn(),
  },
}));

vi.mock('@/modules/orders/queries', () => ({
  isActiveDeliveryDriver: vi.fn(),
}));

vi.mock('next/cache', () => ({
  revalidateTag: vi.fn(),
}));

import { db } from '@/db/drizzle';
import { isActiveDeliveryDriver } from '@/modules/orders/queries';
import {
  assignOrderDeliveryDriver,
  changeDeliveryFee,
  changeOrderStatus,
  changePaymentStatus,
  completeDelivery,
} from '@/modules/orders/writes';
import { orderFixture } from '@/test/utils/order-fixtures';

const dbMock = vi.mocked(db);
const findFirstMock = dbMock.query.orders.findFirst as unknown as Mock;
const executeMock = dbMock.execute as unknown as Mock;
const updateWhereMock = vi.fn();
const updateSetMock = vi.fn();
const updateMock = dbMock.update as unknown as Mock;
const isActiveDriverMock = vi.mocked(isActiveDeliveryDriver);
const revalidateTagMock = vi.mocked(revalidateTag);

const baseOrder = { ...orderFixture, deliveryFee: '3.00', total: '23.00' };

describe('order writes', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    findFirstMock.mockResolvedValue(baseOrder);
    executeMock.mockResolvedValue({ rows: [{ order_id: 'o1' }] });
    updateWhereMock.mockReturnValue({ returning: vi.fn().mockResolvedValue([{ id: 'o1' }]) });
    updateSetMock.mockReturnValue({ where: updateWhereMock });
    updateMock.mockReturnValue({ set: updateSetMock });
    isActiveDriverMock.mockResolvedValue(true);
  });

  it('changes order status and expires the orders tag', async () => {
    await expect(
      changeOrderStatus({ orderId: 'o1', newStatus: 'ready', actorId: 'u1' })
    ).resolves.toEqual({ ok: true });
    expect(executeMock).toHaveBeenCalledTimes(1);
    expect(revalidateTagMock).toHaveBeenCalledWith('orders', { expire: 0 });
  });

  it('allows moving an in-flight delivery order back one step without fee/driver requirements', async () => {
    findFirstMock.mockResolvedValue({
      ...baseOrder,
      status: 'preparing',
      orderType: 'delivery',
      deliveryFee: null,
      total: '20.00',
    });
    await expect(
      changeOrderStatus({ orderId: 'o1', newStatus: 'pending', actorId: 'u1' })
    ).resolves.toEqual({ ok: true });

    findFirstMock.mockResolvedValue({
      ...baseOrder,
      status: 'ready',
      orderType: 'delivery',
      deliveredById: null,
    });
    await expect(
      changeOrderStatus({ orderId: 'o1', newStatus: 'preparing', actorId: 'u1' })
    ).resolves.toEqual({ ok: true });
    expect(executeMock).toHaveBeenCalledTimes(2);
  });

  it('returns a typed failure without expiring the tag when a transition is rejected', async () => {
    findFirstMock.mockResolvedValue({ ...baseOrder, status: 'completed' });

    await expect(
      changeOrderStatus({ orderId: 'o1', newStatus: 'preparing', actorId: 'u1' })
    ).resolves.toEqual({ ok: false, reason: 'invalidTransition' });
    expect(executeMock).not.toHaveBeenCalled();
    expect(revalidateTagMock).not.toHaveBeenCalled();
  });

  it('maps a failed status write to writeFailed', async () => {
    executeMock.mockRejectedValue(new Error('db down'));

    await expect(
      changeOrderStatus({ orderId: 'o1', newStatus: 'ready', actorId: 'u1' })
    ).resolves.toEqual({ ok: false, reason: 'writeFailed' });
    expect(revalidateTagMock).not.toHaveBeenCalled();
  });

  it('assigns a delivery driver and expires the orders tag', async () => {
    await expect(assignOrderDeliveryDriver({ orderId: 'o1', driverId: 'd1' })).resolves.toEqual({
      ok: true,
    });
    expect(revalidateTagMock).toHaveBeenCalledWith('orders', { expire: 0 });
  });

  it('rejects an inactive driver before writing', async () => {
    isActiveDriverMock.mockResolvedValue(false);

    await expect(
      assignOrderDeliveryDriver({ orderId: 'o1', driverId: 'missing' })
    ).resolves.toEqual({
      ok: false,
      reason: 'deliveryDriverInvalid',
    });
    expect(executeMock).not.toHaveBeenCalled();
  });

  it('completes an assigned delivery and expires the orders tag', async () => {
    findFirstMock.mockResolvedValue({
      ...baseOrder,
      status: 'ready',
      deliveredById: 'd1',
    });

    await expect(completeDelivery({ orderId: 'o1', driverId: 'd1' })).resolves.toEqual({
      ok: true,
    });
    expect(isActiveDriverMock).toHaveBeenCalledWith('d1');
    expect(revalidateTagMock).toHaveBeenCalledWith('orders', { expire: 0 });
  });

  it('rejects completion for a deactivated driver with unauthorized', async () => {
    isActiveDriverMock.mockResolvedValue(false);

    await expect(completeDelivery({ orderId: 'o1', driverId: 'd1' })).resolves.toEqual({
      ok: false,
      reason: 'unauthorized',
    });
    expect(findFirstMock).not.toHaveBeenCalled();
    expect(executeMock).not.toHaveBeenCalled();
  });

  it('records payment history and expires the orders tag', async () => {
    await expect(
      changePaymentStatus({
        orderId: 'o1',
        paymentStatus: 'paid',
        paymentMethod: 'cash',
        actorId: 'u1',
      })
    ).resolves.toEqual({ ok: true });
    expect(revalidateTagMock).toHaveBeenCalledWith('orders', { expire: 0 });
  });

  it('returns orderNotFound without expiring the tag when payment finds no row', async () => {
    executeMock.mockResolvedValue({ rows: [] });

    await expect(
      changePaymentStatus({
        orderId: 'missing',
        paymentStatus: 'paid',
        paymentMethod: 'cash',
        actorId: 'u1',
      })
    ).resolves.toEqual({ ok: false, reason: 'orderNotFound' });
    expect(revalidateTagMock).not.toHaveBeenCalled();
  });

  it('updates the delivery fee, returns the normalized total, and expires the tag', async () => {
    await expect(changeDeliveryFee({ orderId: 'o1', deliveryFee: '3.5' })).resolves.toEqual({
      ok: true,
      deliveryFee: '3.50',
      total: '23.50',
    });
    expect(updateSetMock).toHaveBeenCalledWith(
      expect.objectContaining({ deliveryFee: '3.50', total: '23.50' })
    );
    expect(revalidateTagMock).toHaveBeenCalledWith('orders', { expire: 0 });
  });
});
