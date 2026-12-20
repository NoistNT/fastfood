import type { Mock } from 'vitest';

import { revalidateTag } from 'next/cache';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/db/drizzle', () => ({
  db: {
    query: { orders: { findFirst: vi.fn() } },
    execute: vi.fn(),
    update: vi.fn(),
    select: vi.fn(),
    insert: vi.fn(),
    batch: vi.fn(),
  },
}));

vi.mock('@/modules/orders/queries', () => ({
  isActiveDeliveryDriver: vi.fn(),
}));

vi.mock('@/modules/customers/customers', () => ({
  findCustomerById: vi.fn(),
  createCustomer: vi.fn(),
}));

vi.mock('@/lib/inventory-management', () => ({
  deductInventoryForOrder: vi.fn(),
}));

vi.mock('next/cache', () => ({
  revalidateTag: vi.fn(),
  unstable_cache: (fn: unknown) => fn,
}));

import { db } from '@/db/drizzle';
import { deductInventoryForOrder } from '@/lib/inventory-management';
import { findCustomerById } from '@/modules/customers/customers';
import { isActiveDeliveryDriver } from '@/modules/orders/queries';
import {
  assignDeliveryDriver,
  changeDeliveryFee,
  changeOrderStatus,
  changePaymentStatus,
  completeDelivery,
  createIntakeOrder,
} from '@/modules/orders/writes';

const dbMock = vi.mocked(db);
const findFirstMock = dbMock.query.orders.findFirst as unknown as Mock;
const executeMock = dbMock.execute as unknown as Mock;
const updateWhereMock = vi.fn();
const updateSetMock = vi.fn();
const updateMock = dbMock.update as unknown as Mock;
const isActiveDriverMock = vi.mocked(isActiveDeliveryDriver);
const deductInventoryMock = vi.mocked(deductInventoryForOrder);
const findCustomerByIdMock = vi.mocked(findCustomerById);
const revalidateTagMock = vi.mocked(revalidateTag);

const baseOrder = {
  id: 'o1',
  customerId: 'c1',
  takenById: 'u1',
  deliveredById: null as string | null,
  subtotal: '20.00',
  deliveryFee: '3.00' as string | null,
  total: '23.00',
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

const customer = {
  id: 'c1',
  name: 'Ana',
  phoneNumber: '5491123456789',
  address: 'Calle 1',
  notes: '',
};

function mockCatalog() {
  dbMock.select.mockImplementation(
    () =>
      ({
        from: () => ({
          where: () => Promise.resolve([{ id: 1, price: '10.00', available: true }]),
        }),
      }) as never
  );
}

function mockAtomicWrites() {
  const insert = vi.fn(() => ({ values: () => ({}) }));
  dbMock.insert.mockImplementation(insert as never);
  dbMock.batch.mockResolvedValue([[], [], [], []] as never);
  return insert;
}

describe('order writes', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    findFirstMock.mockResolvedValue(baseOrder);
    executeMock.mockResolvedValue({ rows: [{ order_id: 'o1' }] });
    updateWhereMock.mockReturnValue({ returning: vi.fn().mockResolvedValue([{ id: 'o1' }]) });
    updateSetMock.mockReturnValue({ where: updateWhereMock });
    updateMock.mockReturnValue({ set: updateSetMock });
    isActiveDriverMock.mockResolvedValue(true);
    deductInventoryMock.mockResolvedValue({ applied: [], shortfalls: [] });
    findCustomerByIdMock.mockResolvedValue(customer);
    mockCatalog();
  });

  it('changes order status and expires the orders tag', async () => {
    await expect(
      changeOrderStatus({ orderId: 'o1', newStatus: 'ready', actorId: 'u1' })
    ).resolves.toEqual({ ok: true });
    expect(executeMock).toHaveBeenCalledTimes(1);
    expect(revalidateTagMock).toHaveBeenCalledWith('orders', { expire: 0 });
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
    await expect(assignDeliveryDriver({ orderId: 'o1', driverId: 'd1' })).resolves.toEqual({
      ok: true,
    });
    expect(revalidateTagMock).toHaveBeenCalledWith('orders', { expire: 0 });
  });

  it('rejects an inactive driver before writing', async () => {
    isActiveDriverMock.mockResolvedValue(false);

    await expect(assignDeliveryDriver({ orderId: 'o1', driverId: 'missing' })).resolves.toEqual({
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
      changePaymentStatus({ orderId: 'o1', paymentStatus: 'paid', actorId: 'u1' })
    ).resolves.toEqual({ ok: true });
    expect(revalidateTagMock).toHaveBeenCalledWith('orders', { expire: 0 });
  });

  it('returns orderNotFound without expiring the tag when payment finds no row', async () => {
    executeMock.mockResolvedValue({ rows: [] });

    await expect(
      changePaymentStatus({ orderId: 'missing', paymentStatus: 'paid', actorId: 'u1' })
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

  it('expires the orders tag and deducts stock after intake', async () => {
    const insert = mockAtomicWrites();

    const result = await createIntakeOrder({
      customerId: 'c1',
      items: [{ productId: 1, quantity: 1 }],
      orderType: 'pickup',
      source: 'phone',
      paymentMethod: 'cash',
      paymentStatus: 'paid',
      takenById: 'u1',
    });

    expect(insert).toHaveBeenCalledTimes(4);
    expect(revalidateTagMock).toHaveBeenCalledWith('orders', { expire: 0 });
    expect(deductInventoryMock).toHaveBeenCalledWith(result.id);
  });

  it('logs intake shortfalls while still returning the created order', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    mockAtomicWrites();
    deductInventoryMock.mockResolvedValue({
      applied: [],
      shortfalls: [{ ingredientId: 7, requested: 2, available: 0 }],
    });

    const result = await createIntakeOrder({
      customerId: 'c1',
      items: [{ productId: 1, quantity: 1 }],
      orderType: 'pickup',
      source: 'phone',
      paymentMethod: 'cash',
      paymentStatus: 'unpaid',
      takenById: 'u1',
    });

    expect(result.id).toBeTruthy();
    expect(errorSpy).toHaveBeenCalledWith(
      '[orders] Order transcribed with insufficient inventory',
      expect.objectContaining({ orderId: result.id, shortfallCount: 1 })
    );
    errorSpy.mockRestore();
  });

  it('logs intake inventory failures without failing the created order', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    mockAtomicWrites();
    deductInventoryMock.mockRejectedValue(new Error('inventory down'));

    await expect(
      createIntakeOrder({
        customerId: 'c1',
        items: [{ productId: 1, quantity: 1 }],
        orderType: 'pickup',
        source: 'phone',
        paymentMethod: 'cash',
        paymentStatus: 'unpaid',
        takenById: 'u1',
      })
    ).resolves.toMatchObject({ customerId: 'c1' });
    expect(errorSpy).toHaveBeenCalledWith(
      '[orders] Inventory deduction failed for transcribed order',
      expect.objectContaining({ errorName: 'Error' })
    );
    expect(JSON.stringify(errorSpy.mock.calls[0])).not.toContain('inventory down');
    errorSpy.mockRestore();
  });
});
