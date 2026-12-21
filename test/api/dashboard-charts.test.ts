// Mock dependencies before imports
vi.mock('@/lib/auth/session');
vi.mock('@/lib/api-response');
vi.mock('@/lib/clock');
vi.mock('@/db/drizzle');

import type { SQL } from 'drizzle-orm';
import type { UserWithRoles } from '@/types/auth';

import { PgDialect } from 'drizzle-orm/pg-core';
import { describe, expect, it, vi, beforeEach } from 'vitest';

import { GET as getCharts } from '@/app/api/dashboard/charts/route';
import { getSession } from '@/lib/auth/session';
import { getNow } from '@/lib/clock';
import { apiSuccess, apiError } from '@/lib/api-response';
import { lazyDeferred } from '@/test/utils/deferred';
import { db } from '@/db/drizzle';

const mockGetSession = vi.mocked(getSession);
const mockGetNow = vi.mocked(getNow);
const mockApiSuccess = vi.mocked(apiSuccess);
const mockApiError = vi.mocked(apiError);
const mockDb = vi.mocked(db);

const mockUser: UserWithRoles = {
  id: '550e8400-e29b-41d4-a716-446655440000',
  email: 'admin@example.com',
  name: 'Admin User',
  lastLoginAt: null,
  deletedAt: null,
  createdAt: new Date(),
  updatedAt: new Date(),
  roles: [{ id: 1, name: 'admin', description: 'Administrator' }],
};

function userWithRole(role: string): UserWithRoles {
  return {
    ...mockUser,
    roles: [{ id: 2, name: role, description: role }],
  };
}

interface MockChartQueryRows {
  revenue?: unknown[];
  status?: unknown[];
  forecast?: { current: string; previous: string };
  summary?: { total: string };
  coverage?: { earliest: string | null };
}

function mockChartQueries(input: MockChartQueryRows = {}) {
  const {
    revenue = [],
    status = [],
    forecast = { current: '0', previous: '0' },
    summary = { total: '0' },
    coverage = { earliest: null },
  } = input;
  mockDb.select.mockReset();
  mockDb.select
    .mockReturnValueOnce({
      from: vi.fn().mockReturnValue({
        where: vi.fn().mockReturnValue({
          groupBy: vi.fn().mockReturnValue({
            orderBy: vi.fn().mockResolvedValue(revenue),
          }),
        }),
      }),
    } as never)
    .mockReturnValueOnce({
      from: vi.fn().mockReturnValue({
        where: vi.fn().mockReturnValue({
          groupBy: vi.fn().mockResolvedValue(status),
        }),
      }),
    } as never)
    .mockReturnValueOnce({
      from: vi.fn().mockReturnValue({
        where: vi.fn().mockResolvedValue([forecast]),
      }),
    } as never)
    .mockReturnValueOnce({
      from: vi.fn().mockReturnValue({
        where: vi.fn().mockResolvedValue([summary]),
      }),
    } as never)
    .mockReturnValueOnce({
      from: vi.fn().mockReturnValue({
        where: vi.fn().mockResolvedValue([coverage]),
      }),
    } as never);
}

describe('/api/dashboard/charts', () => {
  beforeEach(() => {
    vi.clearAllMocks();

    // Set up default mock responses
    mockApiSuccess.mockImplementation(
      (data) =>
        ({
          json: () =>
            Promise.resolve({
              success: true,
              data,
              meta: { timestamp: new Date().toISOString() },
            }),
          status: 200,
        }) as never
    );

    mockApiError.mockImplementation(
      (code, message, options) =>
        ({
          json: () =>
            Promise.resolve({
              success: false,
              error: { code, message },
              meta: { timestamp: new Date().toISOString() },
            }),
          status: options?.status ?? 500,
        }) as never
    );

    mockGetSession.mockResolvedValue(mockUser);
    mockGetNow.mockReturnValue(new Date('2026-01-15T15:00:00.000Z'));
  });

  describe('GET /api/dashboard/charts', () => {
    it('should return 401 when user is not authenticated', async () => {
      mockGetSession.mockResolvedValue(null);

      const request = new Request('http://localhost:3000/api/dashboard/charts');
      const response = await getCharts(request);
      const result = await response.json();

      expect(response.status).toBe(401);
      expect(result.success).toBe(false);
      expect(result.error.code).toBe('UNAUTHORIZED');
    });

    it('should return 403 for civilians without an operational role', async () => {
      mockGetSession.mockResolvedValue(userWithRole('customer'));

      const request = new Request('http://localhost:3000/api/dashboard/charts');
      const response = await getCharts(request);
      const result = await response.json();

      expect(response.status).toBe(403);
      expect(result.success).toBe(false);
      expect(result.error.code).toBe('FORBIDDEN');
    });

    it('should keep analytics admin-only for staff sessions', async () => {
      mockGetSession.mockResolvedValue(userWithRole('staff'));

      const request = new Request('http://localhost:3000/api/dashboard/charts');
      const response = await getCharts(request);
      const result = await response.json();

      expect(response.status).toBe(403);
      expect(result.success).toBe(false);
      expect(result.error.code).toBe('FORBIDDEN');
    });

    it('should return chart data for default period (30d)', async () => {
      const mockRevenueData = [
        { date: '2024-01-01', revenue: 150.5, orderCount: 3 },
        { date: '2024-01-02', revenue: 200.25, orderCount: 4 },
      ];

      const mockStatusData = [
        { status: 'completed', count: 5 },
        { status: 'pending', count: 2 },
      ];

      mockChartQueries({
        revenue: mockRevenueData,
        status: mockStatusData,
        forecast: { current: '250.00', previous: '200.00' },
      });

      const request = new Request('http://localhost:3000/api/dashboard/charts');
      const response = await getCharts(request);
      const result = await response.json();

      expect(response.status).toBe(200);
      expect(result.success).toBe(true);
      expect(result.data.revenueData).toEqual([
        { date: '2024-01-01', revenue: 150.5, orders: 3 },
        { date: '2024-01-02', revenue: 200.25, orders: 4 },
      ]);
      expect(result.data.statusData).toEqual([
        { status: 'pending', count: 2 },
        { status: 'completed', count: 5 },
      ]);
      expect(result.data.forecast).toEqual({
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
      expect(result.data.period).toBe('30d');
    });

    it('should return chart data for custom period', async () => {
      mockChartQueries();

      const request = new Request('http://localhost:3000/api/dashboard/charts?period=1w');
      const response = await getCharts(request);
      const result = await response.json();

      expect(response.status).toBe(200);
      expect(result.success).toBe(true);
      expect(result.data.period).toBe('1w');
    });

    it('should include a period summary with previous-period change', async () => {
      mockChartQueries({
        revenue: [
          { date: '2024-01-01', revenue: 150, orderCount: 3 },
          { date: '2024-01-02', revenue: 200, orderCount: 4 },
        ],
        status: [{ status: 'completed', count: 7 }],
        summary: { total: '200.00' },
      });

      const request = new Request('http://localhost:3000/api/dashboard/charts?period=1w');
      const response = await getCharts(request);
      const result = await response.json();

      expect(result.data.period).toBe('1w');
      expect(result.data.summary).toEqual({
        totalRevenue: 350,
        orderCount: 7,
        previousRevenue: 200,
        revenueChange: 0.75,
        rangeStart: '2026-01-08',
        rangeEnd: '2026-01-15',
        dataAvailableFrom: null,
      });
    });

    it('should omit summary change for all time while keeping the fixed forecast', async () => {
      mockChartQueries({
        revenue: [{ date: '2024-01-01', revenue: 100, orderCount: 2 }],
        status: [{ status: 'completed', count: 2 }],
        forecast: { current: '250.00', previous: '200.00' },
      });

      const request = new Request('http://localhost:3000/api/dashboard/charts?period=all');
      const response = await getCharts(request);
      const result = await response.json();

      expect(result.data.period).toBe('all');
      expect(mockDb.select).toHaveBeenCalledTimes(4);
      expect(result.data.summary).toEqual({
        totalRevenue: 100,
        orderCount: 2,
        previousRevenue: null,
        revenueChange: null,
        rangeStart: null,
        rangeEnd: '2026-01-15',
        dataAvailableFrom: null,
      });
      expect(result.data.forecast).toMatchObject({
        currentRevenue: 250,
        previousRevenue: 200,
        trend: 'up',
      });
    });

    it('should sort status buckets in workflow order, omit zeros, and report coverage', async () => {
      mockChartQueries({
        status: [
          { status: 'cancelled', count: 2 },
          { status: 'completed', count: 0 },
          { status: 'ready', count: 1 },
          { status: 'pending', count: 3 },
        ],
        coverage: { earliest: '2024-01-01' },
      });

      const request = new Request('http://localhost:3000/api/dashboard/charts?period=1w');
      const response = await getCharts(request);
      const result = await response.json();

      expect(result.data.statusData).toEqual([
        { status: 'pending', count: 3 },
        { status: 'ready', count: 1 },
        { status: 'cancelled', count: 2 },
      ]);
      expect(result.data.summary.rangeStart).toBe('2026-01-08');
      expect(result.data.summary.dataAvailableFrom).toBe('2024-01-01');
    });

    it('should handle invalid period gracefully (defaults to 30d)', async () => {
      mockChartQueries();

      const request = new Request('http://localhost:3000/api/dashboard/charts?period=invalid');
      const response = await getCharts(request);
      const result = await response.json();

      expect(response.status).toBe(200);
      expect(result.success).toBe(true);
      expect(result.data.period).toBe('30d'); // unknown values coerce to the default
    });

    it('should start all chart queries before awaiting any of them', async () => {
      mockDb.select.mockReset();
      const revenue = lazyDeferred<unknown[]>();
      const status = lazyDeferred<unknown[]>();
      const forecast = lazyDeferred<unknown[]>();
      const previous = lazyDeferred<unknown[]>();
      const coverage = lazyDeferred<unknown[]>();

      mockDb.select
        .mockReturnValueOnce({
          from: vi.fn().mockReturnValue({
            where: vi.fn().mockReturnValue({
              groupBy: vi.fn().mockReturnValue({
                orderBy: vi.fn().mockReturnValue(revenue),
              }),
            }),
          }),
        } as never)
        .mockReturnValueOnce({
          from: vi.fn().mockReturnValue({
            where: vi.fn().mockReturnValue({
              groupBy: vi.fn().mockReturnValue(status),
            }),
          }),
        } as never)
        .mockReturnValueOnce({
          from: vi.fn().mockReturnValue({
            where: vi.fn().mockReturnValue(forecast),
          }),
        } as never)
        .mockReturnValueOnce({
          from: vi.fn().mockReturnValue({
            where: vi.fn().mockReturnValue(previous),
          }),
        } as never)
        .mockReturnValueOnce({
          from: vi.fn().mockReturnValue({
            where: vi.fn().mockReturnValue(coverage),
          }),
        } as never);

      let settled = false;
      const request = new Request('http://localhost:3000/api/dashboard/charts');
      const responsePromise = getCharts(request).then((response) => {
        settled = true;
        return response;
      });

      await new Promise((resolve) => setTimeout(resolve, 0));
      expect(mockDb.select).toHaveBeenCalledTimes(5);
      expect(revenue.subscriptions).toBe(1);
      expect(status.subscriptions).toBe(1);
      expect(forecast.subscriptions).toBe(1);
      expect(previous.subscriptions).toBe(1);
      expect(coverage.subscriptions).toBe(1);
      expect(settled).toBe(false);

      revenue.resolve([
        { date: '2024-01-01', revenue: 150, orderCount: 3 },
        { date: '2024-01-02', revenue: 200, orderCount: 4 },
      ]);
      status.resolve([
        { status: 'completed', count: 5 },
        { status: 'pending', count: 2 },
      ]);
      forecast.resolve([{ current: '250.00', previous: '200.00' }]);
      previous.resolve([{ total: '200.00' }]);
      coverage.resolve([{ earliest: '2024-01-01' }]);

      const response = await responsePromise;
      const result = await response.json();

      expect(response.status).toBe(200);
      expect(result.data).toEqual({
        revenueData: [
          { date: '2024-01-01', revenue: 150, orders: 3 },
          { date: '2024-01-02', revenue: 200, orders: 4 },
        ],
        statusData: [
          { status: 'pending', count: 2 },
          { status: 'completed', count: 5 },
        ],
        forecast: {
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
        },
        summary: {
          totalRevenue: 350,
          orderCount: 7,
          previousRevenue: 200,
          revenueChange: 0.75,
          rangeStart: '2025-12-16',
          rangeEnd: '2026-01-15',
          dataAvailableFrom: '2024-01-01',
        },
        period: '30d',
      });
    });

    it('should read the clock once and share that instant across forecast and period summary', async () => {
      mockDb.select.mockReset();
      const now = new Date('2026-01-15T16:30:00.000Z');
      mockGetNow.mockReturnValue(now);
      const capturedWhere: SQL[] = [];
      const captureWhere = (clause: SQL, rows: unknown[]) => {
        capturedWhere.push(clause);
        return Promise.resolve(rows);
      };

      mockDb.select
        .mockReturnValueOnce({
          from: vi.fn().mockReturnValue({
            where: vi.fn().mockReturnValue({
              groupBy: vi.fn().mockReturnValue({ orderBy: vi.fn().mockResolvedValue([]) }),
            }),
          }),
        } as never)
        .mockReturnValueOnce({
          from: vi.fn().mockReturnValue({
            where: vi.fn().mockReturnValue({ groupBy: vi.fn().mockResolvedValue([]) }),
          }),
        } as never)
        .mockReturnValueOnce({
          from: vi.fn().mockReturnValue({
            where: vi.fn((clause: SQL) => captureWhere(clause, [{ current: '0', previous: '0' }])),
          }),
        } as never)
        .mockReturnValueOnce({
          from: vi.fn().mockReturnValue({
            where: vi.fn((clause: SQL) => captureWhere(clause, [{ total: '0' }])),
          }),
        } as never)
        .mockReturnValueOnce({
          from: vi.fn().mockReturnValue({
            where: vi.fn().mockResolvedValue([{ earliest: null }]),
          }),
        } as never);

      const response = await getCharts(new Request('http://localhost:3000/api/dashboard/charts'));
      const result = await response.json();

      expect(response.status).toBe(200);
      expect(result.data.period).toBe('30d');
      expect(mockGetNow).toHaveBeenCalledTimes(1);
      expect(capturedWhere).toHaveLength(2);

      const dialect = new PgDialect();
      const forecastParams = dialect.sqlToQuery(capturedWhere[0]).params;
      const periodPreviousParams = dialect.sqlToQuery(capturedWhere[1]).params;
      const forecastPreviousStart = new Date(Date.UTC(2025, 10, 17)).toISOString();
      const forecastEndExclusive = new Date(Date.UTC(2026, 0, 16)).toISOString();
      const periodPreviousStart = new Date(now.getTime() - 60 * 24 * 60 * 60 * 1000).toISOString();
      const periodStart = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000).toISOString();

      expect(forecastParams).toEqual([forecastPreviousStart, forecastEndExclusive, 'cancelled']);
      expect(periodPreviousParams).toEqual([periodPreviousStart, periodStart, 'cancelled']);

      const forecastSelection = mockDb.select.mock.calls[2]?.[0] as {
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
    });
  });

  it('returns 503 with a generic error and logs instead of fabricating data on DB failure', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    mockDb.select.mockReset();
    mockDb.select
      .mockReturnValueOnce({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            groupBy: vi.fn().mockReturnValue({
              orderBy: vi.fn().mockRejectedValue(
                Object.assign(new Error('ECONNREFUSED postgres://secret'), {
                  code: 'ECONNREFUSED',
                })
              ),
            }),
          }),
        }),
      } as never)
      .mockReturnValueOnce({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            groupBy: vi.fn().mockResolvedValue([]),
          }),
        }),
      } as never)
      .mockReturnValueOnce({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockResolvedValue([{ current: '0', previous: '0' }]),
        }),
      } as never)
      .mockReturnValueOnce({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockResolvedValue([{ total: '0' }]),
        }),
      } as never)
      .mockReturnValueOnce({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockResolvedValue([{ earliest: null }]),
        }),
      } as never);

    const request = new Request('http://localhost:3000/api/dashboard/charts');
    const response = await getCharts(request);
    const result = await response.json();

    expect(response.status).toBe(503);
    expect(result.success).toBe(false);
    expect(result.error.code).toBe('INTERNAL_ERROR');
    expect(result.error.message).toBe('Failed to fetch chart data');
    expect(result.data).toBeUndefined();
    expect(JSON.stringify(result)).not.toContain('ECONNREFUSED');
    expect(errorSpy).toHaveBeenCalledWith(
      '[dashboard] Chart data query failed',
      expect.objectContaining({ errorName: 'Error', errorCode: 'ECONNREFUSED' })
    );
    expect(JSON.stringify(errorSpy.mock.calls[0])).not.toContain('postgres://secret');
    errorSpy.mockRestore();
  });
});
