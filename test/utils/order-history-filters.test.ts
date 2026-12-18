import { describe, expect, it } from 'vitest';

import { parseOrderHistoryParams } from '@/modules/orders/history';

const DRIVER_ID = '550e8400-e29b-41d4-a716-446655440001';

describe('parseOrderHistoryParams', () => {
  it('defaults to an unfiltered first page', () => {
    expect(parseOrderHistoryParams({})).toEqual({
      q: '',
      status: undefined,
      source: undefined,
      paymentStatus: undefined,
      driverId: undefined,
      from: undefined,
      to: undefined,
      page: 1,
    });
  });

  it('keeps valid filters and takes the first repeated value', () => {
    const filters = parseOrderHistoryParams({
      q: ['  Alice  ', 'ignored'],
      status: 'completed',
      source: 'phone',
      paymentStatus: 'paid',
      driverId: DRIVER_ID,
      from: '2026-12-01',
      to: '2026-12-18',
      page: '3',
    });

    expect(filters).toEqual({
      q: 'Alice',
      status: 'completed',
      source: 'phone',
      paymentStatus: 'paid',
      driverId: DRIVER_ID,
      from: '2026-12-01',
      to: '2026-12-18',
      page: 3,
    });
  });

  it('drops invalid enum, uuid, date, and page values', () => {
    const filters = parseOrderHistoryParams({
      status: 'bogus',
      source: 'carrier-pigeon',
      paymentStatus: 'pending',
      driverId: 'not-a-uuid',
      from: '2026-02-30',
      to: 'yesterday',
      page: '-2',
    });

    expect(filters).toEqual({
      q: '',
      status: undefined,
      source: undefined,
      paymentStatus: undefined,
      driverId: undefined,
      from: undefined,
      to: undefined,
      page: 1,
    });
  });

  it('accepts integer numeric page values from JSON and rejects fractions', () => {
    expect(parseOrderHistoryParams({ page: 4 }).page).toBe(4);
    expect(parseOrderHistoryParams({ page: 0 }).page).toBe(1);
    expect(parseOrderHistoryParams({ page: 2.5 }).page).toBe(1);
  });
});
