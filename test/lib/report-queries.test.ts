// Mock dependencies before imports
vi.mock('@/db/drizzle', () => ({
  db: {
    select: vi.fn(),
  },
}));
vi.mock('@/lib/clock', () => ({
  getNow: vi.fn(),
}));

import type { SQL } from 'drizzle-orm';

import { PgDialect } from 'drizzle-orm/pg-core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { db } from '@/db/drizzle';
import { getNow } from '@/lib/clock';
import { getDashboardCharts } from '@/modules/dashboard/report-queries';

const mockDb = vi.mocked(db);
const mockGetNow = vi.mocked(getNow);
const dialect = new PgDialect();

const DAY_MS = 24 * 60 * 60 * 1000;
const NOW = new Date('2026-01-15T15:00:00.000Z');

type ChartQueryKind = 'revenue' | 'status' | 'forecast' | 'previous' | 'coverage';

interface MockChartRows {
  revenue?: unknown[];
  status?: unknown[];
  forecast?: { current: string; previous: string };
  previous?: { total: string };
  coverage?: { earliest: string | null };
}

function queryKind(selection: unknown): ChartQueryKind | null {
  if (typeof selection !== 'object' || selection === null) return null;
  const keys = Object.keys(selection).sort().join(',');
  switch (keys) {
    case 'date,orderCount,revenue':
      return 'revenue';
    case 'count,status':
      return 'status';
    case 'current,previous':
      return 'forecast';
    case 'total':
      return 'previous';
    case 'earliest':
      return 'coverage';
    default:
      return null;
  }
}

function mockChartQueries(input: MockChartRows = {}) {
  const {
    revenue = [],
    status = [],
    forecast = { current: '0', previous: '0' },
    previous = { total: '0' },
    coverage = { earliest: null },
  } = input;
  const rowsByKind: Record<ChartQueryKind, unknown[]> = {
    revenue,
    status,
    forecast: [forecast],
    previous: [previous],
    coverage: [coverage],
  };
  const whereByKind = new Map<ChartQueryKind, SQL>();
  const selectionByKind = new Map<ChartQueryKind, unknown>();

  mockDb.select.mockReset();
  mockDb.select.mockImplementation(((selection: unknown) => {
    const kind = queryKind(selection);
    if (!kind) throw new Error('Unexpected chart query selection');
    selectionByKind.set(kind, selection);
    const rows = rowsByKind[kind];
    const builder: Record<string, unknown> = {};
    builder.from = () => builder;
    builder.where = (clause: SQL) => {
      whereByKind.set(kind, clause);
      return builder;
    };
    builder.groupBy = () => builder;
    builder.orderBy = () => Promise.resolve(rows);
    builder.then = (resolve: (value: unknown[]) => unknown, reject: (reason: unknown) => unknown) =>
      Promise.resolve(rows).then(resolve, reject);
    return builder;
  }) as never);

  return { whereByKind, selectionByKind };
}

function queryParams(clause: SQL | undefined): unknown[] {
  if (!clause) throw new Error('Missing captured SQL clause');
  return dialect.sqlToQuery(clause).params;
}

describe('getDashboardCharts', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetNow.mockReturnValue(NOW);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('maps every rolling period to its exact millisecond range and previous window', async () => {
    const cases = [
      ['1w', 7],
      ['2w', 14],
      ['30d', 30],
      ['6m', 180],
      ['1y', 365],
    ] as const;

    for (const [period, days] of cases) {
      mockGetNow.mockClear();
      const { whereByKind } = mockChartQueries();

      await getDashboardCharts(period);

      const start = new Date(NOW.getTime() - days * DAY_MS);
      const previousStart = new Date(start.getTime() - days * DAY_MS);
      expect(queryParams(whereByKind.get('revenue'))).toEqual([start.toISOString(), 'cancelled']);
      expect(queryParams(whereByKind.get('status'))).toEqual([start.toISOString()]);
      expect(queryParams(whereByKind.get('previous'))).toEqual([
        previousStart.toISOString(),
        start.toISOString(),
        'cancelled',
      ]);
      expect(mockGetNow).toHaveBeenCalledTimes(1);
    }
  });

  it('starts all-time at local 2020-01-01 and skips the previous-period query', async () => {
    const { whereByKind, selectionByKind } = mockChartQueries({
      coverage: { earliest: '2024-01-01' },
    });

    const result = await getDashboardCharts('all');

    expect(mockDb.select).toHaveBeenCalledTimes(4);
    expect(whereByKind.has('previous')).toBe(false);
    expect(selectionByKind.has('previous')).toBe(false);
    expect(queryParams(whereByKind.get('revenue'))).toEqual([
      new Date(2020, 0, 1).toISOString(),
      'cancelled',
    ]);
    expect(queryParams(whereByKind.get('status'))).toEqual([new Date(2020, 0, 1).toISOString()]);
    expect(result.period).toBe('all');
    expect(result.summary).toEqual({
      totalRevenue: 0,
      orderCount: 0,
      previousRevenue: null,
      revenueChange: null,
      rangeStart: '2024-01-01',
      rangeEnd: '2026-01-15',
      dataAvailableFrom: '2024-01-01',
    });
  });

  it('shapes revenue/status buckets and rounds the summary from its query rows', async () => {
    mockChartQueries({
      revenue: [
        { date: '2026-01-01', revenue: '0.1', orderCount: '2' },
        { date: '2026-01-02', revenue: '0.2', orderCount: '3' },
      ],
      status: [
        { status: 'cancelled', count: '2' },
        { status: 'mystery', count: '1' },
        { status: 'completed', count: '0' },
        { status: 'ready', count: '1' },
        { status: 'pending', count: '3' },
        { status: 'pending', count: '1' },
      ],
      forecast: { current: '10.00', previous: '0' },
      previous: { total: '0.20' },
      coverage: { earliest: '2024-01-01' },
    });

    const result = await getDashboardCharts('30d');

    expect(result.revenueData).toEqual([
      { date: '2026-01-01', revenue: 0.1, orders: 2 },
      { date: '2026-01-02', revenue: 0.2, orders: 3 },
    ]);
    expect(result.statusData).toEqual([
      { status: 'pending', count: 4 },
      { status: 'ready', count: 1 },
      { status: 'cancelled', count: 2 },
      { status: 'mystery', count: 1 },
    ]);
    expect(result.summary).toMatchObject({
      totalRevenue: 0.3,
      orderCount: 8,
      previousRevenue: 0.2,
      rangeStart: '2025-12-16',
      rangeEnd: '2026-01-15',
      dataAvailableFrom: '2024-01-01',
    });
    expect(result.summary.revenueChange).toBeCloseTo(0.5);
    expect(result.forecast).toMatchObject({
      currentRevenue: 10,
      previousRevenue: 0,
      growthRate: null,
      projectedRevenue: null,
      trend: null,
    });
  });

  it('reports null change with zero previous revenue and rejects malformed coverage keys', async () => {
    mockChartQueries({
      previous: { total: '0' },
      coverage: { earliest: 'not-a-date' },
    });

    const result = await getDashboardCharts('1w');

    expect(result.summary).toEqual({
      totalRevenue: 0,
      orderCount: 0,
      previousRevenue: 0,
      revenueChange: null,
      rangeStart: '2026-01-08',
      rangeEnd: '2026-01-15',
      dataAvailableFrom: null,
    });
  });

  it('keeps the fixed 30-day forecast window independent of the selected period', async () => {
    const { selectionByKind, whereByKind } = mockChartQueries({
      forecast: { current: '250.00', previous: '200.00' },
    });

    const result = await getDashboardCharts('1y');

    expect(result.period).toBe('1y');
    expect(result.forecast).toEqual({
      currentRevenue: 250,
      previousRevenue: 200,
      growthRate: 0.25,
      projectedRevenue: 312.5,
      trend: 'up',
      window: {
        previousStart: '2025-11-17',
        previousEnd: '2025-12-16',
        currentStart: '2025-12-17',
        currentEnd: '2026-01-15',
        nextStart: '2026-01-16',
        nextEnd: '2026-02-14',
      },
    });
    const forecastSelection = selectionByKind.get('forecast') as {
      current: SQL;
      previous: SQL;
    };
    expect(dialect.sqlToQuery(forecastSelection.current).params).toEqual([
      new Date(Date.UTC(2025, 11, 17)),
      new Date(Date.UTC(2026, 0, 16)),
    ]);
    expect(dialect.sqlToQuery(forecastSelection.previous).params).toEqual([
      new Date(Date.UTC(2025, 10, 17)),
      new Date(Date.UTC(2025, 11, 17)),
    ]);
    expect(queryParams(whereByKind.get('forecast'))).toEqual([
      new Date(Date.UTC(2025, 10, 17)).toISOString(),
      new Date(Date.UTC(2026, 0, 16)).toISOString(),
      'cancelled',
    ]);
  });

  it('buckets day keys and SQL labels in the configured business timezone', async () => {
    vi.stubEnv('NEXT_PUBLIC_BUSINESS_TIMEZONE', 'America/Argentina/Buenos_Aires');
    mockGetNow.mockReturnValue(new Date('2026-01-15T02:00:00.000Z'));
    const { selectionByKind } = mockChartQueries();

    const result = await getDashboardCharts('1w');

    expect(result.summary.rangeStart).toBe('2026-01-07');
    expect(result.summary.rangeEnd).toBe('2026-01-14');
    expect(result.forecast.window.currentEnd).toBe('2026-01-14');
    const revenueSelection = selectionByKind.get('revenue') as { date: SQL };
    const dayBucket = dialect.sqlToQuery(revenueSelection.date);
    expect(dayBucket.sql).toContain("AT TIME ZONE 'UTC'");
    expect(dayBucket.params).toEqual(['America/Argentina/Buenos_Aires']);
  });
});
