import { describe, expect, it } from 'vitest';

import {
  isDashboardChartsPayload,
  isOrderHistoryResult,
  parseCustomerMergePreview,
  parseCustomerSearchResult,
  parseDashboardChartsPayload,
  parseDuplicateCustomer,
  parseOrderHistoryResult,
  parseProductsList,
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

  it('validates product list payloads', () => {
    const product = {
      id: 1,
      name: 'Burger',
      description: null,
      price: '10.00',
      available: true,
      createdAt: '2026-01-15T10:00:00.000Z',
      updatedAt: '2026-01-15T10:00:00.000Z',
      ingredients: ['Meat'],
      ingredientIds: [2],
    };
    expect(parseProductsList([product])).toEqual([product]);
    expect(() => parseProductsList({ products: [product] })).toThrow();
    expect(() => parseProductsList([{ ...product, ingredientIds: ['2'] }])).toThrow();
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
