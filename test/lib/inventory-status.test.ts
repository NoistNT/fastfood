import { beforeEach, describe, expect, it, vi } from 'vitest';

const selectResults: unknown[][] = [];
const whereConditions: unknown[] = [];

vi.mock('@/db/drizzle', () => ({
  db: {
    select: () => {
      const rows = selectResults.shift() ?? [];
      const builder = {
        from: () => builder,
        innerJoin: () => builder,
        where: (condition: unknown) => {
          whereConditions.push(condition);
          return builder;
        },
        groupBy: () => builder,
        orderBy: () => builder,
        limit: () => builder,
        then: (resolve: (rows: unknown[]) => unknown, reject: (e: unknown) => unknown) =>
          Promise.resolve(rows).then(resolve, reject),
      };
      return builder;
    },
  },
}));

import { getStockStatus } from '@/lib/inventory-status';
import {
  getInventoryStats,
  getLowStockAlerts,
  stockNeedsAttentionSql,
} from '@/modules/dashboard/inventory-queries';
import { getDashboardSummary } from '@/modules/dashboard/summary-queries';
import { sqlWalk } from '@/test/utils/sql-helpers';

describe('getStockStatus', () => {
  it.each([
    [0, 5, 'out'],
    [1, 5, 'low'],
    [5, 5, 'low'],
    [6, 5, 'normal'],
    [0, 0, 'out'],
    [1, 0, 'normal'],
    [-1, 0, 'low'],
  ] as const)('classifies quantity %i with threshold %i as %s', (quantity, threshold, status) => {
    expect(getStockStatus(quantity, threshold)).toBe(status);
  });
});

describe('inventory stock status parity', () => {
  beforeEach(() => {
    selectResults.length = 0;
    whereConditions.length = 0;
  });

  it('splits out-of-stock and low counts using the shared classifier', async () => {
    selectResults.push([
      { quantity: 0, minThreshold: 2, price: '2.00' },
      { quantity: 2, minThreshold: 2, price: '2.00' },
      { quantity: 3, minThreshold: 2, price: '2.00' },
      { quantity: 0, minThreshold: 0, price: '2.00' },
      { quantity: 1, minThreshold: 0, price: '2.00' },
    ]);

    const stats = await getInventoryStats();

    expect(stats).toEqual({
      totalItems: 5,
      lowStockItems: 1,
      outOfStockItems: 2,
      totalValue: 12,
    });
  });

  it('uses the shared at-or-below-threshold attention predicate for alerts and summary', async () => {
    const predicateText = sqlWalk(stockNeedsAttentionSql()).text;
    expect(predicateText).toContain('quantity');
    expect(predicateText).toContain('min_threshold');
    expect(predicateText).toContain('<=');
    expect(predicateText).toMatch(/=\s*0/);
    expect(predicateText).toContain('OR');

    selectResults.push([]);
    await getLowStockAlerts();
    expect(whereConditions).toHaveLength(1);
    expect(sqlWalk(whereConditions[0]).text).toBe(predicateText);

    whereConditions.length = 0;
    selectResults.push(
      [{ ordersToday: 0 }],
      [],
      [],
      [{ missingFee: '0', unassignedDriver: '0' }],
      [{ count: '0' }],
      []
    );
    await getDashboardSummary();
    expect(whereConditions.some((condition) => sqlWalk(condition).text === predicateText)).toBe(
      true
    );
  });
});
