import { describe, expect, it } from 'vitest';

import {
  isDashboardChartsPayload,
  isOrderHistoryResult,
  parseCustomerMergePreview,
  parseCustomerSearchResult,
  parseDashboardChartsPayload,
  parseDashboardSummary,
  parseDuplicateCustomer,
  parseIntakeOrderResult,
  parseJsonObject,
  parseOrderHistoryResult,
  parseProductsList,
  parseSessionPayload,
  parseStaffCreateResult,
  parseStaffMutationResult,
  parseStaffResetLinkResult,
} from '@/modules/dashboard/client-contracts';

const chartsPayload = {
  revenueData: [{ date: '2026-01-15', revenue: 150, orders: 2 }],
  statusData: [{ status: 'completed', count: 2 }],
  forecast: {
    currentRevenue: 150,
    previousRevenue: 100,
    growthRate: 0.5,
    projectedRevenue: 225,
    trend: 'up',
    window: {
      previousStart: '2025-11-17',
      previousEnd: '2025-12-16',
      currentStart: '2025-12-17',
      currentEnd: '2026-01-15',
      nextStart: '2026-01-16',
      nextEnd: '2026-02-14',
    },
  },
  summary: {
    totalRevenue: 150,
    orderCount: 2,
    previousRevenue: 100,
    revenueChange: 0.5,
    rangeStart: '2026-01-08',
    rangeEnd: '2026-01-15',
    dataAvailableFrom: '2026-01-08',
  },
  period: '1w',
};

const summaryPayload = {
  ordersToday: 12,
  pending: 2,
  preparing: 3,
  ready: 1,
  completedToday: 6,
  cancelledToday: 1,
  activeQueueTotal: 6,
  activeQueue: [
    {
      id: 'order-1',
      status: 'pending',
      createdAt: '2026-01-15T10:00:00.000Z',
      contactName: 'Jane Smith',
    },
  ],
  needsAttention: { missingFee: 1, unassignedDriver: 0, lowStock: 2 },
  recentOrders: [
    {
      id: 'order-2',
      total: 25.5,
      status: 'completed',
      createdAt: '2026-01-15T09:00:00.000Z',
      contactName: 'Alice Johnson',
      orderType: 'delivery',
    },
  ],
};

const orderHistoryResult = {
  orders: [
    {
      order: {
        id: 'o1',
        customerId: 'c1',
        subtotal: '20.00',
        deliveryFee: null,
        total: '20.00',
        status: 'completed',
        orderType: 'pickup',
        source: 'phone',
        paymentMethod: 'cash',
        paymentStatus: 'paid',
        contactName: 'Ana',
        contactPhone: '5491100000000',
        deliveryAddress: '',
        deliveryDirections: '',
        deliveryNotes: '',
        notes: '',
        createdAt: '2026-01-15T10:00:00.000Z',
        updatedAt: '2026-01-15T10:00:00.000Z',
        takenBy: null,
        deliveredBy: null,
        statusHistory: [],
        paymentHistory: [],
      },
      items: [{ id: 1, name: 'Burger', quantity: 1, subtotal: '20.00' }],
    },
  ],
  total: 1,
  page: 1,
  pageSize: 20,
  totalPages: 1,
  drivers: [{ id: 'd1', name: 'Dana' }],
  driverTotals: [{ driverId: 'd1', driverName: 'Dana', completedCount: 1, totalEarned: '3.50' }],
};

describe('client contracts', () => {
  it('accepts valid dashboard chart payloads and rejects malformed ones', () => {
    expect(isDashboardChartsPayload(chartsPayload)).toBe(true);
    expect(parseDashboardChartsPayload(chartsPayload)).toEqual(chartsPayload);
    expect(isDashboardChartsPayload({ ...chartsPayload, period: 'bogus' })).toBe(false);
    expect(isDashboardChartsPayload({ ...chartsPayload, revenueData: [{ revenue: 1 }] })).toBe(
      false
    );
    expect(
      isDashboardChartsPayload({
        ...chartsPayload,
        forecast: { ...chartsPayload.forecast, window: { previousStart: 'bad' } },
      })
    ).toBe(false);
    expect(
      isDashboardChartsPayload({
        ...chartsPayload,
        forecast: {
          ...chartsPayload.forecast,
          window: { ...chartsPayload.forecast.window, currentStart: '2025-02-30' },
        },
      })
    ).toBe(false);
    expect(
      isDashboardChartsPayload({
        ...chartsPayload,
        summary: { ...chartsPayload.summary, rangeStart: 'yesterday' },
      })
    ).toBe(false);
    expect(() => parseDashboardChartsPayload({ data: chartsPayload })).toThrow();
  });

  it('parses dashboard summaries and normalizes timestamps to dates', () => {
    const parsed = parseDashboardSummary(summaryPayload);
    expect(parsed.activeQueue[0].createdAt).toBeInstanceOf(Date);
    expect(parsed.recentOrders[0].createdAt).toBeInstanceOf(Date);
    expect(parsed).toMatchObject({
      ordersToday: 12,
      completedToday: 6,
      cancelledToday: 1,
      activeQueueTotal: 6,
      needsAttention: { lowStock: 2 },
    });
    expect(parsed.recentOrders[0]).toMatchObject({
      id: 'order-2',
      total: 25.5,
      contactName: 'Alice Johnson',
      orderType: 'delivery',
    });
    expect(() =>
      parseDashboardSummary({ ...summaryPayload, activeQueue: [{ id: 'x' }] })
    ).toThrow();
    expect(() =>
      parseDashboardSummary({
        ...summaryPayload,
        recentOrders: [{ ...summaryPayload.recentOrders[0], orderType: 'drone' }],
      })
    ).toThrow();
  });

  it('accepts valid order history payloads and rejects malformed order rows', () => {
    expect(isOrderHistoryResult(orderHistoryResult)).toBe(true);
    expect(parseOrderHistoryResult(orderHistoryResult)).toBe(orderHistoryResult);
    expect(isOrderHistoryResult({ ...orderHistoryResult, orders: [{ order: { id: 'o1' } }] })).toBe(
      false
    );
    expect(isOrderHistoryResult({ ...orderHistoryResult, totalPages: 'one' })).toBe(false);
    expect(
      isOrderHistoryResult({
        ...orderHistoryResult,
        orders: [
          {
            ...orderHistoryResult.orders[0],
            order: { ...orderHistoryResult.orders[0].order, deliveryNotes: null },
          },
        ],
      })
    ).toBe(false);
    expect(
      isOrderHistoryResult({
        ...orderHistoryResult,
        orders: [
          {
            ...orderHistoryResult.orders[0],
            order: { ...orderHistoryResult.orders[0].order, deliveryDirections: null },
          },
        ],
      })
    ).toBe(false);
  });

  it('validates customer search results and duplicate customer details', () => {
    const customer = {
      id: 'c1',
      name: 'Ana',
      phoneNumber: '5491100000000',
      addresses: [{ id: 'a1', address: 'Calle 1', directions: 'Portón verde', isDefault: true }],
    };
    expect(parseCustomerSearchResult({ customers: [customer] })).toEqual([customer]);
    expect(() => parseCustomerSearchResult({ customers: [{ id: 'c1' }] })).toThrow();
    expect(() =>
      parseCustomerSearchResult({
        customers: [{ ...customer, addresses: [{ ...customer.addresses[0], isDefault: false }] }],
      })
    ).not.toThrow();
    expect(() =>
      parseCustomerSearchResult({
        customers: [{ ...customer, addresses: [{ ...customer.addresses[0], directions: null }] }],
      })
    ).toThrow();
    expect(() =>
      parseCustomerSearchResult({
        customers: [
          {
            ...customer,
            addresses: [
              customer.addresses[0],
              { ...customer.addresses[0], id: 'a2', isDefault: true },
            ],
          },
        ],
      })
    ).toThrow();
    expect(() => parseCustomerSearchResult(null)).toThrow();
    expect(parseDuplicateCustomer({ customer })).toEqual(customer);
    expect(parseDuplicateCustomer({ customer: { id: 'c1' } })).toBeUndefined();
    expect(parseDuplicateCustomer(null)).toBeUndefined();
  });

  it('validates product catalog item payloads', () => {
    const product = {
      id: 1,
      name: 'Burger',
      description: null,
      price: '10.00',
      available: true,
      ingredients: ['Meat'],
      ingredientIds: [2],
    };
    expect(parseProductsList([product])).toEqual([product]);
    expect(() => parseProductsList({ products: [product] })).toThrow();
    expect(() => parseProductsList([{ ...product, ingredientIds: ['2'] }])).toThrow();
  });

  it('validates intake order results', () => {
    const order = {
      id: 'o1',
      customerId: 'c1',
      subtotal: '10.00',
      deliveryFee: null,
      total: '10.00',
      status: 'pending',
      orderType: 'pickup',
      source: 'phone',
      paymentMethod: 'cash',
      paymentStatus: 'unpaid',
    };
    expect(parseIntakeOrderResult(order)).toEqual(order);
    expect(() => parseIntakeOrderResult({ ...order, status: 'completed' })).toThrow();
    expect(() => parseIntakeOrderResult({ ...order, orderType: 'drone' })).toThrow();
  });

  it('validates session, staff create, and generic object payloads', () => {
    const user = {
      id: 'u1',
      email: 'staff@example.com',
      name: 'Staff',
      lastLoginAt: null,
      deletedAt: null,
      createdAt: '2026-01-15T10:00:00.000Z',
      updatedAt: '2026-01-15T10:00:00.000Z',
      roles: [{ id: 1, name: 'staff', description: 'Staff role' }],
    };
    expect(parseSessionPayload({ user })).toEqual({ user });
    expect(parseSessionPayload({ user: null })).toEqual({ user: null });
    expect(() => parseSessionPayload({ user: { ...user, passwordHash: 'secret' } })).toThrow();
    expect(() => parseSessionPayload({})).toThrow();

    const created = { staff: { name: 'Ana' }, setupUrl: null, emailSent: false };
    expect(parseStaffCreateResult(created)).toEqual(created);
    expect(() => parseStaffCreateResult({ ...created, emailSent: 'yes' })).toThrow();
    expect(() => parseStaffCreateResult({ staff: {} })).toThrow();

    expect(parseJsonObject({ ok: true })).toEqual({ ok: true });
    expect(() => parseJsonObject(null)).toThrow();

    expect(parseStaffMutationResult({ staff: { id: 'u1' } })).toEqual({
      staff: { id: 'u1' },
    });
    expect(() => parseStaffMutationResult({})).toThrow();
    expect(parseStaffResetLinkResult({ url: 'http://localhost/reset', emailSent: true })).toEqual({
      url: 'http://localhost/reset',
      emailSent: true,
    });
    expect(() => parseStaffResetLinkResult({ url: null, emailSent: true })).toThrow();
  });

  it('validates customer merge preview payloads', () => {
    const preview = {
      winner: { id: 'w1', name: 'Ana' },
      loser: { id: 'l1', name: 'Ana Dupe' },
      ordersMoving: 2,
      fieldsFilling: ['addresses'],
    };
    expect(parseCustomerMergePreview(preview)).toEqual(preview);
    expect(() => parseCustomerMergePreview({ ...preview, ordersMoving: 'two' })).toThrow();
    expect(() => parseCustomerMergePreview({ ...preview, fieldsFilling: [1] })).toThrow();
    expect(() => parseCustomerMergePreview({ ...preview, fieldsFilling: ['notes'] })).toThrow();
  });
});
