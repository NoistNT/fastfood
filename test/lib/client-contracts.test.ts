import { describe, expect, it } from 'vitest';

import {
  isDashboardChartsPayload,
  isOrderHistoryResult,
  parseCustomerMergePreview,
  parseCustomerSearchResult,
  parseDashboardChartsPayload,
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
  },
  summary: {
    totalRevenue: 150,
    orderCount: 2,
    previousRevenue: 100,
    revenueChange: 0.5,
  },
  period: '1w',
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
    expect(() => parseDashboardChartsPayload({ data: chartsPayload })).toThrow();
  });

  it('accepts valid order history payloads and rejects malformed order rows', () => {
    expect(isOrderHistoryResult(orderHistoryResult)).toBe(true);
    expect(parseOrderHistoryResult(orderHistoryResult)).toBe(orderHistoryResult);
    expect(isOrderHistoryResult({ ...orderHistoryResult, orders: [{ order: { id: 'o1' } }] })).toBe(
      false
    );
    expect(isOrderHistoryResult({ ...orderHistoryResult, totalPages: 'one' })).toBe(false);
  });

  it('validates customer search results and duplicate customer details', () => {
    const customer = {
      id: 'c1',
      name: 'Ana',
      phoneNumber: '5491100000000',
      address: 'Calle 1',
      notes: null,
    };
    expect(parseCustomerSearchResult({ customers: [customer] })).toEqual([customer]);
    expect(() => parseCustomerSearchResult({ customers: [{ id: 'c1' }] })).toThrow();
    expect(() => parseCustomerSearchResult(null)).toThrow();
    expect(parseDuplicateCustomer({ customer })).toEqual(customer);
    expect(parseDuplicateCustomer({ customer: { id: 'c1' } })).toBeUndefined();
    expect(parseDuplicateCustomer(null)).toBeUndefined();
  });

  it('validates product list payloads from the GET projection without timestamps', () => {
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
      fieldsFilling: ['address'],
    };
    expect(parseCustomerMergePreview(preview)).toEqual(preview);
    expect(() => parseCustomerMergePreview({ ...preview, ordersMoving: 'two' })).toThrow();
    expect(() => parseCustomerMergePreview({ ...preview, fieldsFilling: [1] })).toThrow();
  });
});
