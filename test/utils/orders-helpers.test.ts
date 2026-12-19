import { describe, expect, it } from 'vitest';

import {
  canTransition,
  getNextStatusRequirements,
  isTerminalStatus,
  isValidStatus,
  mergeOrderActivity,
  toOrderDetailsData,
  validateData,
} from '@/modules/orders/helpers';
import {
  ORDER_STATUS,
  ORDER_TYPE,
  type DashboardOrderView,
  type OrderPaymentHistoryView,
  type OrderStatusHistoryView,
} from '@/modules/orders/types';

describe('canTransition', () => {
  it('allows the kitchen progression', () => {
    expect(canTransition(ORDER_STATUS.PENDING, ORDER_STATUS.PREPARING)).toBe(true);
    expect(canTransition(ORDER_STATUS.PREPARING, ORDER_STATUS.READY)).toBe(true);
    expect(canTransition(ORDER_STATUS.READY, ORDER_STATUS.COMPLETED)).toBe(true);
  });

  it('allows cancelling before completion', () => {
    expect(canTransition(ORDER_STATUS.PENDING, ORDER_STATUS.CANCELLED)).toBe(true);
    expect(canTransition(ORDER_STATUS.PREPARING, ORDER_STATUS.CANCELLED)).toBe(true);
    expect(canTransition(ORDER_STATUS.READY, ORDER_STATUS.CANCELLED)).toBe(true);
  });

  it('prevents skipping steps and leaving terminal states', () => {
    expect(canTransition(ORDER_STATUS.PENDING, ORDER_STATUS.READY)).toBe(false);
    expect(canTransition(ORDER_STATUS.PREPARING, ORDER_STATUS.COMPLETED)).toBe(false);
    expect(canTransition(ORDER_STATUS.COMPLETED, ORDER_STATUS.PENDING)).toBe(false);
    expect(canTransition(ORDER_STATUS.CANCELLED, ORDER_STATUS.PREPARING)).toBe(false);
    expect(canTransition(ORDER_STATUS.COMPLETED, ORDER_STATUS.CANCELLED)).toBe(false);
  });

  it('handles same status transition', () => {
    expect(canTransition(ORDER_STATUS.PENDING, ORDER_STATUS.PENDING)).toBe(false);
    expect(canTransition(ORDER_STATUS.PREPARING, ORDER_STATUS.PREPARING)).toBe(false);
  });
});

describe('isValidStatus', () => {
  it('returns true for valid order statuses', () => {
    expect(isValidStatus(ORDER_STATUS.PENDING)).toBe(true);
    expect(isValidStatus(ORDER_STATUS.PREPARING)).toBe(true);
    expect(isValidStatus(ORDER_STATUS.READY)).toBe(true);
    expect(isValidStatus(ORDER_STATUS.COMPLETED)).toBe(true);
    expect(isValidStatus(ORDER_STATUS.CANCELLED)).toBe(true);
  });

  it('returns false for legacy and unknown statuses', () => {
    expect(isValidStatus('PROCESSING')).toBe(false);
    expect(isValidStatus('shipped')).toBe(false);
    expect(isValidStatus('delivered')).toBe(false);
    expect(isValidStatus('invalid')).toBe(false);
    expect(isValidStatus('')).toBe(false);
  });

  it('returns false for partial matches', () => {
    expect(isValidStatus('pend')).toBe(false);
    expect(isValidStatus('preparing_')).toBe(false);
  });

  it('is case sensitive', () => {
    expect(isValidStatus('PENDING')).toBe(false);
    expect(isValidStatus('pending')).toBe(true);
  });
});

describe('isTerminalStatus', () => {
  it('treats completed and cancelled as terminal', () => {
    expect(isTerminalStatus(ORDER_STATUS.COMPLETED)).toBe(true);
    expect(isTerminalStatus(ORDER_STATUS.CANCELLED)).toBe(true);
  });

  it('keeps active kitchen states non-terminal', () => {
    expect(isTerminalStatus(ORDER_STATUS.PENDING)).toBe(false);
    expect(isTerminalStatus(ORDER_STATUS.PREPARING)).toBe(false);
    expect(isTerminalStatus(ORDER_STATUS.READY)).toBe(false);
  });
});

describe('getNextStatusRequirements', () => {
  const base = {
    status: ORDER_STATUS.PENDING,
    orderType: ORDER_TYPE.DELIVERY,
    deliveryFee: null,
    deliveredBy: null,
  };

  it('only advances pickup orders without fee or driver requirements', () => {
    expect(
      getNextStatusRequirements({
        ...base,
        orderType: ORDER_TYPE.PICKUP,
      })
    ).toEqual({
      nextStatus: ORDER_STATUS.PREPARING,
      needsFee: false,
      needsDriver: false,
    });
    expect(
      getNextStatusRequirements({
        ...base,
        status: ORDER_STATUS.READY,
        orderType: ORDER_TYPE.PICKUP,
      })
    ).toEqual({
      nextStatus: ORDER_STATUS.COMPLETED,
      needsFee: false,
      needsDriver: false,
    });
  });

  it('requires a delivery fee only when ready or completed is next', () => {
    expect(getNextStatusRequirements({ ...base, status: ORDER_STATUS.PENDING })).toEqual({
      nextStatus: ORDER_STATUS.PREPARING,
      needsFee: false,
      needsDriver: false,
    });
    expect(getNextStatusRequirements({ ...base, status: ORDER_STATUS.PREPARING })).toEqual({
      nextStatus: ORDER_STATUS.READY,
      needsFee: true,
      needsDriver: false,
    });
    expect(
      getNextStatusRequirements({
        ...base,
        status: ORDER_STATUS.PREPARING,
        deliveryFee: '0.00',
      })
    ).toEqual({
      nextStatus: ORDER_STATUS.READY,
      needsFee: false,
      needsDriver: false,
    });
  });

  it('requires both fee and driver before completing a delivery order', () => {
    expect(getNextStatusRequirements({ ...base, status: ORDER_STATUS.READY })).toEqual({
      nextStatus: ORDER_STATUS.COMPLETED,
      needsFee: true,
      needsDriver: true,
    });
    expect(
      getNextStatusRequirements({
        ...base,
        status: ORDER_STATUS.READY,
        deliveryFee: '3.50',
      })
    ).toEqual({
      nextStatus: ORDER_STATUS.COMPLETED,
      needsFee: false,
      needsDriver: true,
    });
    expect(
      getNextStatusRequirements({
        ...base,
        status: ORDER_STATUS.READY,
        deliveryFee: '3.50',
        deliveredBy: { id: 'd1', name: 'Dana' },
      })
    ).toEqual({
      nextStatus: ORDER_STATUS.COMPLETED,
      needsFee: false,
      needsDriver: false,
    });
    expect(
      getNextStatusRequirements({
        ...base,
        status: ORDER_STATUS.READY,
        deliveredBy: { id: 'd1', name: 'Dana' },
      })
    ).toEqual({
      nextStatus: ORDER_STATUS.COMPLETED,
      needsFee: true,
      needsDriver: false,
    });
  });

  it('clears requirements on terminal orders', () => {
    for (const status of [ORDER_STATUS.COMPLETED, ORDER_STATUS.CANCELLED]) {
      expect(getNextStatusRequirements({ ...base, status })).toEqual({
        nextStatus: undefined,
        needsFee: false,
        needsDriver: false,
      });
    }
  });
});

describe('toOrderDetailsData', () => {
  const createdAt = new Date('2026-12-16T10:00:00Z');
  const view = {
    order: {
      id: 'order-1',
      subtotal: '20.00',
      deliveryFee: null,
      total: '20.00',
      status: 'preparing',
      source: 'phone',
      orderType: 'delivery',
      paymentMethod: 'cash',
      paymentStatus: 'unpaid',
      contactName: 'Jane Smith',
      contactPhone: '5491133333333',
      deliveryAddress: 'Calle 1',
      notes: 'Ring bell',
      createdAt,
      takenBy: null,
      deliveredBy: null,
      statusHistory: [],
      paymentHistory: [],
    },
    items: [],
  } as unknown as DashboardOrderView;

  it('projects every details field and preserves null actors', () => {
    expect(toOrderDetailsData(view)).toEqual({
      id: 'order-1',
      subtotal: '20.00',
      deliveryFee: null,
      total: '20.00',
      status: 'preparing',
      source: 'phone',
      orderType: 'delivery',
      paymentMethod: 'cash',
      paymentStatus: 'unpaid',
      contactName: 'Jane Smith',
      contactPhone: '5491133333333',
      deliveryAddress: 'Calle 1',
      notes: 'Ring bell',
      createdAt,
      takenBy: null,
      deliveredBy: null,
    });
  });

  it('keeps a delivered-by actor and turns a missing one into null', () => {
    const driver = { id: 'd1', name: 'Dana' };
    const withDriver = {
      ...view,
      order: { ...view.order, takenBy: { id: 'u1', name: 'Bob' }, deliveredBy: driver },
    } as DashboardOrderView;
    expect(toOrderDetailsData(withDriver).deliveredBy).toEqual(driver);
    expect(toOrderDetailsData(withDriver).takenBy).toEqual({ id: 'u1', name: 'Bob' });

    const withoutDeliveredBy = {
      ...view,
      order: { ...view.order, deliveredBy: undefined },
    } as unknown as DashboardOrderView;
    expect(toOrderDetailsData(withoutDeliveredBy).deliveredBy).toBeNull();
  });
});

describe('mergeOrderActivity', () => {
  const actor = { id: 'u1', name: 'Bob' };
  const makeStatus = (overrides: Partial<OrderStatusHistoryView> = {}): OrderStatusHistoryView => ({
    id: 'h1',
    orderId: 'order-1',
    status: ORDER_STATUS.PENDING,
    changedById: 'u1',
    createdAt: new Date('2026-12-16T10:00:00Z'),
    updatedAt: new Date('2026-12-16T10:00:00Z'),
    changedBy: actor,
    ...overrides,
  });
  const makePayment = (
    overrides: Partial<OrderPaymentHistoryView> = {}
  ): OrderPaymentHistoryView => ({
    id: 'p1',
    orderId: 'order-1',
    paymentStatus: 'unpaid',
    createdAt: new Date('2026-12-16T10:00:00Z'),
    changedBy: actor,
    ...overrides,
  });

  it('merges status and payment events in chronological order', () => {
    const statusHistory = [
      makeStatus({
        id: 'h1',
        status: ORDER_STATUS.PENDING,
        createdAt: new Date('2026-12-16T10:00:00Z'),
      }),
      makeStatus({
        id: 'h2',
        status: ORDER_STATUS.PREPARING,
        createdAt: new Date('2026-12-16T10:20:00Z'),
      }),
    ];
    const paymentHistory = [
      makePayment({ id: 'p1', createdAt: new Date('2026-12-16T10:10:00Z') }),
      makePayment({
        id: 'p2',
        paymentStatus: 'paid',
        createdAt: new Date('2026-12-16T10:30:00Z'),
      }),
    ];

    const activity = mergeOrderActivity(statusHistory, paymentHistory);

    expect(activity.map((event) => `${event.kind}:${event.id}`)).toEqual([
      'status:h1',
      'payment:p1',
      'status:h2',
      'payment:p2',
    ]);
    expect(activity[0]).toMatchObject({
      kind: 'status',
      status: ORDER_STATUS.PENDING,
      actor,
      createdAt: new Date('2026-12-16T10:00:00Z'),
    });
    expect(activity[1]).toMatchObject({
      kind: 'payment',
      paymentStatus: 'unpaid',
      actor,
    });
  });

  it('keeps status events before payment events on equal timestamps', () => {
    const timestamp = new Date('2026-12-16T10:00:00Z');
    const activity = mergeOrderActivity(
      [
        makeStatus({ id: 'h1', createdAt: timestamp }),
        makeStatus({ id: 'h2', status: ORDER_STATUS.PREPARING, createdAt: timestamp }),
      ],
      [makePayment({ id: 'p1', createdAt: timestamp })]
    );

    expect(activity.map((event) => `${event.kind}:${event.id}`)).toEqual([
      'status:h1',
      'status:h2',
      'payment:p1',
    ]);
  });

  it('falls back to a status-timestamp id when a status history row has no id', () => {
    const createdAt = new Date('2026-12-16T11:15:00Z');
    const activity = mergeOrderActivity(
      [makeStatus({ id: '', status: ORDER_STATUS.READY, createdAt })],
      []
    );

    expect(activity).toHaveLength(1);
    expect(activity[0].id).toBe(`ready-${createdAt.getTime()}`);
    expect(activity[0].createdAt).toEqual(createdAt);
  });
});

describe('validateData', () => {
  it('validates and returns data for valid input', () => {
    const schema = { safeParse: () => ({ data: 'valid', error: null, success: true }) };
    const result = validateData(schema as any, 'input');
    expect(result).toBe('valid');
  });

  it('throws error for invalid input', () => {
    const mockError = {
      issues: [{ message: 'Invalid input' }],
    };
    const schema = {
      safeParse: () => ({
        data: null,
        error: mockError,
        success: false,
      }),
    };

    expect(() => validateData(schema as any, 'invalid')).toThrow('Invalid input');
  });

  it('throws error with cause containing validation error', () => {
    const mockError = {
      issues: [{ message: 'Required field missing' }],
    };
    const schema = {
      safeParse: () => ({
        data: null,
        error: mockError,
        success: false,
      }),
    };

    expect(() => validateData(schema as any, {})).toThrow('Required field missing');
  });

  it('handles complex validation schemas', () => {
    const schema = {
      safeParse: () => ({
        data: { name: 'John', age: 30 },
        error: null,
        success: true,
      }),
    };

    const input = { name: 'John', age: 30 };
    const result = validateData(schema as any, input);

    expect(result).toEqual({ name: 'John', age: 30 });
  });
});
