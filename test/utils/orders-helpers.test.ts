import { describe, expect, it } from 'vitest';

import { sqlWalk } from '@/test/utils/sql-helpers';
import {
  NEXT_STATUS,
  TERMINAL_ORDER_STATUSES,
  canTransition,
  getDeliveryFeeBreakdown,
  getOrderCardTier,
  isDeliveryFeePending,
  isOrderAgeStale,
  isTerminalStatus,
  isValidStatus,
  getLatestStatusTimestamp,
  mergeOrderActivity,
  toOrderDetailsData,
} from '@/modules/orders/helpers';
import {
  ACTIVE_ORDER_STATUSES,
  DELIVERY_DRIVER_REQUIRED_NEXT_STATUSES,
  DELIVERY_FEE_REQUIRED_NEXT_STATUSES,
  deliveryDriverRequiredForStatus,
  deliveryFeeRequiredForStatus,
  getNextStepBlockers,
  getOrderAttention,
  isActiveOrderStatus,
} from '@/modules/orders/requirements';
import {
  activeOrderStatusSql,
  missingDeliveryDriverAttentionSql,
  missingDeliveryFeeAttentionSql,
} from '@/modules/orders/requirements-sql';
import {
  ORDER_STATUS,
  ORDER_TYPE,
  type DashboardOrderView,
  type OrderPaymentHistoryView,
  type OrderStatus,
  type OrderStatusHistoryView,
} from '@/modules/orders/types';

describe('delivery fee breakdown helpers', () => {
  it('centralizes fee visibility and pending state for every order type and status', () => {
    const pendingDelivery = {
      orderType: ORDER_TYPE.DELIVERY,
      status: ORDER_STATUS.PREPARING,
      deliveryFee: null,
    };
    expect(isDeliveryFeePending(pendingDelivery)).toBe(true);
    expect(getDeliveryFeeBreakdown(pendingDelivery)).toEqual({
      showDelivery: true,
      deliveryFeePending: true,
      feePending: true,
    });

    const cancelledDelivery = { ...pendingDelivery, status: ORDER_STATUS.CANCELLED };
    expect(isDeliveryFeePending(cancelledDelivery)).toBe(false);
    expect(getDeliveryFeeBreakdown(cancelledDelivery)).toEqual({
      showDelivery: false,
      deliveryFeePending: false,
      feePending: false,
    });

    const completedDelivery = { ...pendingDelivery, status: ORDER_STATUS.COMPLETED };
    expect(isDeliveryFeePending(completedDelivery)).toBe(true);
    expect(getDeliveryFeeBreakdown(completedDelivery)).toEqual({
      showDelivery: false,
      deliveryFeePending: false,
      feePending: false,
    });

    const pickup = { ...pendingDelivery, orderType: ORDER_TYPE.PICKUP };
    expect(isDeliveryFeePending(pickup)).toBe(false);
    expect(getDeliveryFeeBreakdown(pickup)).toEqual({
      showDelivery: false,
      deliveryFeePending: true,
      feePending: false,
    });

    const paidDeliveryFee = { ...pendingDelivery, deliveryFee: '3.00' };
    expect(isDeliveryFeePending(paidDeliveryFee)).toBe(false);
    expect(getDeliveryFeeBreakdown(paidDeliveryFee)).toEqual({
      showDelivery: true,
      deliveryFeePending: true,
      feePending: false,
    });
  });
});

describe('isOrderAgeStale', () => {
  it('flags orders waiting longer than two hours from placement', () => {
    const now = new Date('2026-12-20T12:00:00.000Z');
    expect(isOrderAgeStale('2026-12-20T10:00:00.000Z', now.getTime())).toBe(false);
    expect(isOrderAgeStale('2026-12-20T09:59:00.000Z', now.getTime())).toBe(true);
  });
});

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

  it('returns false for unknown statuses', () => {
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

describe('getNextStepBlockers', () => {
  const base = {
    status: ORDER_STATUS.PENDING,
    orderType: ORDER_TYPE.DELIVERY,
    deliveryFee: null,
    deliveredBy: null,
  };

  it('only advances pickup orders without fee or driver requirements', () => {
    expect(
      getNextStepBlockers({
        ...base,
        orderType: ORDER_TYPE.PICKUP,
      })
    ).toEqual({
      nextStatus: ORDER_STATUS.PREPARING,
      feeBlocksNextStep: false,
      driverBlocksNextStep: false,
      blocked: false,
    });
    expect(
      getNextStepBlockers({
        ...base,
        status: ORDER_STATUS.READY,
        orderType: ORDER_TYPE.PICKUP,
      })
    ).toEqual({
      nextStatus: ORDER_STATUS.COMPLETED,
      feeBlocksNextStep: false,
      driverBlocksNextStep: false,
      blocked: false,
    });
  });

  it('requires a delivery fee only when ready or completed is next', () => {
    expect(getNextStepBlockers({ ...base, status: ORDER_STATUS.PENDING })).toEqual({
      nextStatus: ORDER_STATUS.PREPARING,
      feeBlocksNextStep: false,
      driverBlocksNextStep: false,
      blocked: false,
    });
    expect(getNextStepBlockers({ ...base, status: ORDER_STATUS.PREPARING })).toEqual({
      nextStatus: ORDER_STATUS.READY,
      feeBlocksNextStep: true,
      driverBlocksNextStep: false,
      blocked: true,
    });
    expect(
      getNextStepBlockers({
        ...base,
        status: ORDER_STATUS.PREPARING,
        deliveryFee: '0.00',
      })
    ).toEqual({
      nextStatus: ORDER_STATUS.READY,
      feeBlocksNextStep: false,
      driverBlocksNextStep: false,
      blocked: false,
    });
  });

  it('requires both fee and driver before completing a delivery order', () => {
    expect(getNextStepBlockers({ ...base, status: ORDER_STATUS.READY })).toEqual({
      nextStatus: ORDER_STATUS.COMPLETED,
      feeBlocksNextStep: true,
      driverBlocksNextStep: true,
      blocked: true,
    });
    expect(
      getNextStepBlockers({
        ...base,
        status: ORDER_STATUS.READY,
        deliveryFee: '3.50',
      })
    ).toEqual({
      nextStatus: ORDER_STATUS.COMPLETED,
      feeBlocksNextStep: false,
      driverBlocksNextStep: true,
      blocked: true,
    });
    expect(
      getNextStepBlockers({
        ...base,
        status: ORDER_STATUS.READY,
        deliveryFee: '3.50',
        deliveredBy: { id: 'd1', name: 'Dana' },
      })
    ).toEqual({
      nextStatus: ORDER_STATUS.COMPLETED,
      feeBlocksNextStep: false,
      driverBlocksNextStep: false,
      blocked: false,
    });
    expect(
      getNextStepBlockers({
        ...base,
        status: ORDER_STATUS.READY,
        deliveredBy: { id: 'd1', name: 'Dana' },
      })
    ).toEqual({
      nextStatus: ORDER_STATUS.COMPLETED,
      feeBlocksNextStep: true,
      driverBlocksNextStep: false,
      blocked: true,
    });
  });

  it('clears blockers on terminal orders', () => {
    for (const status of [ORDER_STATUS.COMPLETED, ORDER_STATUS.CANCELLED]) {
      expect(getNextStepBlockers({ ...base, status })).toEqual({
        nextStatus: undefined,
        feeBlocksNextStep: false,
        driverBlocksNextStep: false,
        blocked: false,
      });
    }
  });
});

describe('getOrderAttention', () => {
  const base = {
    status: ORDER_STATUS.PENDING,
    orderType: ORDER_TYPE.DELIVERY,
    deliveryFee: null,
    deliveredBy: null,
  };

  it('flags non-terminal delivery orders missing fee or driver early', () => {
    for (const status of ACTIVE_ORDER_STATUSES) {
      expect(getOrderAttention({ ...base, status })).toEqual({
        missingFee: true,
        missingDriver: true,
      });
    }
    expect(
      getOrderAttention({
        ...base,
        status: ORDER_STATUS.PENDING,
        deliveryFee: '0.00',
      })
    ).toEqual({ missingFee: false, missingDriver: true });
    expect(
      getOrderAttention({
        ...base,
        status: ORDER_STATUS.PENDING,
        deliveredBy: { id: 'd1', name: 'Dana' },
      })
    ).toEqual({ missingFee: true, missingDriver: false });
  });

  it('keeps attention separate from next-step blockers', () => {
    const pending = { ...base, status: ORDER_STATUS.PENDING };
    expect(getOrderAttention(pending)).toEqual({ missingFee: true, missingDriver: true });
    expect(getNextStepBlockers(pending).blocked).toBe(false);
  });

  it('never flags pickup or terminal orders', () => {
    expect(getOrderAttention({ ...base, orderType: ORDER_TYPE.PICKUP })).toEqual({
      missingFee: false,
      missingDriver: false,
    });
    for (const status of [ORDER_STATUS.COMPLETED, ORDER_STATUS.CANCELLED]) {
      expect(getOrderAttention({ ...base, status })).toEqual({
        missingFee: false,
        missingDriver: false,
      });
    }
  });
});

describe('order requirement SQL parity', () => {
  const allStatuses = Object.values(ORDER_STATUS);

  it('keeps active statuses equal to non-terminal statuses', () => {
    const nonTerminal = allStatuses.filter((status) => !isTerminalStatus(status));
    expect([...ACTIVE_ORDER_STATUSES]).toEqual(nonTerminal);
    expect([...TERMINAL_ORDER_STATUSES]).toEqual(allStatuses.filter(isTerminalStatus));
    for (const status of allStatuses) {
      expect(isActiveOrderStatus(status)).toBe(!isTerminalStatus(status));
    }
  });

  it('derives the active status SQL list from the shared active statuses', () => {
    const { text, values } = sqlWalk(activeOrderStatusSql());
    const joined = `${text} ${values.join(' ')}`;
    for (const status of ACTIVE_ORDER_STATUSES) {
      expect(joined).toContain(status);
      expect(values).toContain(status);
    }
    for (const status of allStatuses.filter((candidate) => isTerminalStatus(candidate))) {
      expect(joined).not.toContain(status);
      expect(values).not.toContain(status);
    }
  });

  it('mirrors missing fee and driver attention predicates in SQL', () => {
    const feeSql = sqlWalk(missingDeliveryFeeAttentionSql());
    const driverSql = sqlWalk(missingDeliveryDriverAttentionSql());

    for (const sql of [feeSql, driverSql]) {
      const joined = `${sql.text} ${sql.values.join(' ')}`;
      expect(joined).toContain(ORDER_TYPE.DELIVERY);
      expect(joined).toContain('status');
      expect(joined).toContain('IN');
      for (const status of ACTIVE_ORDER_STATUSES) {
        expect(joined).toContain(status);
      }
    }
    expect(feeSql.text).toContain('delivery_fee');
    expect(feeSql.text).toContain('IS NULL');
    expect(driverSql.text).toContain('delivered_by_id');
    expect(driverSql.text).toContain('IS NULL');
  });

  it('keeps blocking status sets and descriptors aligned with transitions', () => {
    const expectedFee = new Set<OrderStatus>([ORDER_STATUS.READY, ORDER_STATUS.COMPLETED]);
    const expectedDriver = new Set<OrderStatus>([ORDER_STATUS.COMPLETED]);
    for (const status of allStatuses) {
      expect(deliveryFeeRequiredForStatus(status)).toBe(expectedFee.has(status));
      expect(deliveryDriverRequiredForStatus(status)).toBe(expectedDriver.has(status));

      const nextStatus = NEXT_STATUS[status];
      const blockers = getNextStepBlockers({
        status,
        orderType: ORDER_TYPE.DELIVERY,
        deliveryFee: null,
        deliveredBy: null,
      });
      expect(blockers.nextStatus).toBe(nextStatus);
      expect(blockers.feeBlocksNextStep).toBe(nextStatus ? expectedFee.has(nextStatus) : false);
      expect(blockers.driverBlocksNextStep).toBe(
        nextStatus ? expectedDriver.has(nextStatus) : false
      );
    }
    expect(new Set(DELIVERY_FEE_REQUIRED_NEXT_STATUSES)).toEqual(expectedFee);
    expect(new Set(DELIVERY_DRIVER_REQUIRED_NEXT_STATUSES)).toEqual(expectedDriver);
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
      deliveryDirections: 'Portón verde',
      deliveryNotes: 'Call on arrival',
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
      deliveryDirections: 'Portón verde',
      deliveryNotes: 'Call on arrival',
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

describe('getLatestStatusTimestamp', () => {
  it('returns the latest timestamp for a status and null when absent', () => {
    const statusHistory = [
      {
        id: 'h1',
        orderId: 'o1',
        status: ORDER_STATUS.COMPLETED,
        changedById: 'u1',
        createdAt: new Date('2026-12-16T10:00:00Z'),
        updatedAt: new Date('2026-12-16T10:00:00Z'),
        changedBy: null,
      },
      {
        id: 'h2',
        orderId: 'o1',
        status: ORDER_STATUS.COMPLETED,
        changedById: 'u1',
        createdAt: new Date('2026-12-16T10:30:00Z'),
        updatedAt: new Date('2026-12-16T10:30:00Z'),
        changedBy: null,
      },
    ];
    expect(getLatestStatusTimestamp(statusHistory, ORDER_STATUS.COMPLETED)).toEqual(
      new Date('2026-12-16T10:30:00Z')
    );
    expect(getLatestStatusTimestamp(statusHistory, ORDER_STATUS.CANCELLED)).toBeNull();
  });
});

describe('getOrderCardTier', () => {
  it('assigns small to at most two items without a note', () => {
    expect(getOrderCardTier(0, false)).toBe('small');
    expect(getOrderCardTier(1, false)).toBe('small');
    expect(getOrderCardTier(2, false)).toBe('small');
  });

  it('assigns mediumItems to three visible items without a note, overflow or not', () => {
    expect(getOrderCardTier(3, false)).toBe('mediumItems');
    expect(getOrderCardTier(5, false)).toBe('mediumItems');
  });

  it('assigns mediumNote to a note with at most two visible items', () => {
    expect(getOrderCardTier(1, true)).toBe('mediumNote');
    expect(getOrderCardTier(2, true)).toBe('mediumNote');
  });

  it('assigns large to a note with the full three-row ledger', () => {
    expect(getOrderCardTier(3, true)).toBe('large');
    expect(getOrderCardTier(5, true)).toBe('large');
  });
});
