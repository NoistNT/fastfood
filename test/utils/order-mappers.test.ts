import type { OrderStatus } from '@/modules/orders/types';

import { describe, expect, it } from 'vitest';

import { mapOrder } from '@/modules/orders/mappers';

const createdAt = new Date('2026-12-16T10:00:00Z');

function makeOrder(status: OrderStatus, history: { status: OrderStatus; createdAt: Date }[]) {
  return {
    id: 'o1',
    customerId: 'c1',
    takenById: 'u1',
    total: '21.97',
    status,
    orderType: 'pickup',
    source: 'phone',
    paymentMethod: 'cash',
    paymentStatus: 'unpaid',
    contactName: 'Jane Smith',
    contactPhone: '5491133333333',
    deliveryAddress: '',
    notes: '',
    createdAt,
    updatedAt: createdAt,
    takenBy: { id: 'u1', name: 'Bob Brown' },
    statusHistory: history.map((row, index) => ({
      id: `h${index}`,
      orderId: 'o1',
      status: row.status,
      createdAt: row.createdAt,
      updatedAt: row.createdAt,
    })),
    orderItems: [{ quantity: 2, product: { id: 1, name: 'Classic Burger', price: '8.99' } }],
  } as never;
}

describe('mapOrder', () => {
  it('uses orders.status as the source of truth even when history shares a timestamp', () => {
    const sameInstant = new Date('2026-12-16T10:00:00Z');
    const view = mapOrder(
      makeOrder('completed', [
        { status: 'pending', createdAt: sameInstant },
        { status: 'preparing', createdAt: sameInstant },
        { status: 'ready', createdAt: sameInstant },
        { status: 'completed', createdAt: sameInstant },
      ])
    );

    expect(view.order.status).toBe('completed');
    expect(view.order.takenBy).toEqual({ id: 'u1', name: 'Bob Brown' });
    expect(view.items).toEqual([{ id: 1, name: 'Classic Burger', quantity: 2, subtotal: '17.98' }]);
  });

  it('keeps history chronological for the timeline', () => {
    const view = mapOrder(
      makeOrder('preparing', [
        { status: 'preparing', createdAt: new Date('2026-12-16T10:20:00Z') },
        { status: 'pending', createdAt: new Date('2026-12-16T10:00:00Z') },
      ])
    );

    expect(view.order.statusHistory.map((entry) => entry.status)).toEqual(['pending', 'preparing']);
  });

  it('synthesizes a single history entry when none was recorded', () => {
    const view = mapOrder(makeOrder('pending', []));

    expect(view.order.statusHistory).toHaveLength(1);
    expect(view.order.statusHistory[0]).toMatchObject({
      status: 'pending',
      createdAt,
    });
  });

  it('keeps money subtotals at two decimals without float artifacts', () => {
    const order = makeOrder('pending', []) as {
      orderItems: { quantity: number; product: { id: number; name: string; price: string } }[];
    };
    order.orderItems = [{ quantity: 3, product: { id: 2, name: 'Fries', price: '8.99' } }];

    const view = mapOrder(order as never);

    expect(view.items).toEqual([{ id: 2, name: 'Fries', quantity: 3, subtotal: '26.97' }]);
    expect(view.order).not.toHaveProperty('orderItems');
  });
});
