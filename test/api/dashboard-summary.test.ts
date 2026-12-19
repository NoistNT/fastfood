// Mock dependencies before imports
vi.mock('@/lib/auth/session');
vi.mock('@/lib/api-response');
vi.mock('@/db/drizzle');

import type { SQL } from 'drizzle-orm';
import type { UserWithRoles } from '@/types/auth';

import { describe, expect, it, vi, beforeEach } from 'vitest';

import { GET as getSummary } from '@/app/api/dashboard/summary/route';
import { getSession } from '@/lib/auth/session';
import { apiSuccess, apiError } from '@/lib/api-response';
import { db } from '@/db/drizzle';
import { ACTIVE_ORDER_STATUSES } from '@/modules/orders/requirements';
import { ORDER_STATUS, ORDER_TYPE } from '@/modules/orders/types';
import { sqlWalk } from '@/test/utils/sql-helpers';

const mockGetSession = vi.mocked(getSession);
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

function mockSummaryQueries({
  today = [] as unknown[],
  statuses = [] as unknown[],
  active = [] as unknown[],
  attention = [] as unknown[],
  lowStock = [] as unknown[],
  recent = [] as unknown[],
} = {}) {
  mockDb.select
    .mockReturnValueOnce({
      from: vi.fn().mockReturnValue({
        where: vi.fn().mockResolvedValue(today),
      }),
    } as never)
    .mockReturnValueOnce({
      from: vi.fn().mockReturnValue({
        where: vi.fn().mockReturnValue({
          groupBy: vi.fn().mockResolvedValue(statuses),
        }),
      }),
    } as never)
    .mockReturnValueOnce({
      from: vi.fn().mockReturnValue({
        where: vi.fn().mockReturnValue({
          orderBy: vi.fn().mockReturnValue({
            limit: vi.fn().mockResolvedValue(active),
          }),
        }),
      }),
    } as never)
    .mockReturnValueOnce({
      from: vi.fn().mockReturnValue({
        where: vi.fn().mockResolvedValue(attention),
      }),
    } as never)
    .mockReturnValueOnce({
      from: vi.fn().mockReturnValue({
        where: vi.fn().mockResolvedValue(lowStock),
      }),
    } as never)
    .mockReturnValueOnce({
      from: vi.fn().mockReturnValue({
        orderBy: vi.fn().mockReturnValue({
          limit: vi.fn().mockResolvedValue(recent),
        }),
      }),
    } as never);
}

function lazyDeferred<T>() {
  let resolve!: (value: T) => void;
  let subscriptions = 0;
  const promise = new Promise<T>((res) => {
    resolve = res;
  });
  return {
    then<TResult1 = T, TResult2 = never>(
      onfulfilled?: ((value: T) => TResult1 | PromiseLike<TResult1>) | null,
      onrejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null
    ) {
      subscriptions += 1;
      return promise.then(onfulfilled, onrejected);
    },
    resolve,
    get subscriptions() {
      return subscriptions;
    },
  };
}

describe('/api/dashboard/summary', () => {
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
        }) as any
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
        }) as any
    );

    // Mock authentication
    mockGetSession.mockResolvedValue(mockUser);
  });

  describe('GET /api/dashboard/summary', () => {
    it('should return 401 when user is not authenticated', async () => {
      mockGetSession.mockResolvedValue(null);

      const response = await getSummary();
      const result = await response.json();

      expect(response.status).toBe(401);
      expect(result.success).toBe(false);
      expect(result.error.code).toBe('UNAUTHORIZED');
    });

    it('should return 403 for civilians without an operational role', async () => {
      mockGetSession.mockResolvedValue({
        ...mockUser,
        roles: [{ id: 2, name: 'customer', description: 'Customer' }],
      });

      const response = await getSummary();
      const result = await response.json();

      expect(response.status).toBe(403);
      expect(result.success).toBe(false);
      expect(result.error.code).toBe('FORBIDDEN');
    });

    it('should return operational dashboard summary successfully', async () => {
      const mockTodayStats = [{ ordersToday: 3 }];
      const mockStatusCounts = [
        { status: 'pending', count: 2 },
        { status: 'preparing', count: 1 },
        { status: 'ready', count: 4 },
        { status: 'completed', count: 10 },
        { status: 'cancelled', count: 1 },
      ];
      const mockRecentOrders = [
        {
          id: 'order-1',
          total: '25.99',
          status: 'completed',
          createdAt: new Date(),
          contactName: 'Jane Smith',
          orderType: 'pickup',
        },
        {
          id: 'order-2',
          total: '15.50',
          status: 'pending',
          createdAt: new Date(),
          contactName: 'Alice Johnson',
          orderType: 'delivery',
        },
      ];

      const mockActiveQueue = [
        {
          id: 'order-2',
          status: 'pending',
          createdAt: new Date(),
          contactName: 'Jane Smith',
        },
      ];
      mockSummaryQueries({
        today: mockTodayStats,
        statuses: mockStatusCounts,
        active: mockActiveQueue,
        attention: [{ missingFee: '1', unassignedDriver: '2' }],
        lowStock: [{ count: '3' }],
        recent: mockRecentOrders,
      });

      const response = await getSummary();
      const result = await response.json();

      expect(response.status).toBe(200);
      expect(result.success).toBe(true);
      expect(result.data).toEqual({
        ordersToday: 3,
        pending: 2,
        preparing: 1,
        ready: 4,
        completedToday: 10,
        cancelledToday: 1,
        activeQueueTotal: 7,
        activeQueue: mockActiveQueue,
        needsAttention: { missingFee: 1, unassignedDriver: 2, lowStock: 3 },
        recentOrders: [
          {
            id: 'order-1',
            total: 25.99,
            status: 'completed',
            createdAt: mockRecentOrders[0].createdAt,
            contactName: 'Jane Smith',
            orderType: 'pickup',
          },
          {
            id: 'order-2',
            total: 15.5,
            status: 'pending',
            createdAt: mockRecentOrders[1].createdAt,
            contactName: 'Alice Johnson',
            orderType: 'delivery',
          },
        ],
      });
    });

    it('builds attention counts from the shared order attention predicates', async () => {
      mockSummaryQueries();

      await getSummary();

      const selection = mockDb.select.mock.calls[3]?.[0] as {
        missingFee: unknown;
        unassignedDriver: unknown;
      };
      const feeSql = sqlWalk(selection.missingFee);
      const driverSql = sqlWalk(selection.unassignedDriver);
      const expectedValues = [ORDER_TYPE.DELIVERY, ...ACTIVE_ORDER_STATUSES];
      expect(feeSql.values).toEqual(expect.arrayContaining(expectedValues));
      expect(driverSql.values).toEqual(expect.arrayContaining(expectedValues));
      expect(feeSql.text).toContain('delivery_fee');
      expect(driverSql.text).toContain('delivered_by_id');
    });

    it('excludes cancelled only from today totals while keeping them in status breakdown', async () => {
      let todayWhere: SQL | undefined;
      let statusWhere: SQL | undefined;
      const createdAt = new Date();
      mockDb.select.mockReset();
      mockDb.select
        .mockReturnValueOnce({
          from: vi.fn().mockReturnValue({
            where: vi.fn((clause: SQL) => {
              todayWhere = clause;
              return Promise.resolve([{ ordersToday: 2 }]);
            }),
          }),
        } as never)
        .mockReturnValueOnce({
          from: vi.fn().mockReturnValue({
            where: vi.fn((clause: SQL) => {
              statusWhere = clause;
              return {
                groupBy: vi.fn().mockResolvedValue([
                  { status: 'pending', count: 1 },
                  { status: 'completed', count: 1 },
                  { status: 'cancelled', count: 1 },
                ]),
              };
            }),
          }),
        } as never)
        .mockReturnValueOnce({
          from: vi.fn().mockReturnValue({
            where: vi.fn().mockReturnValue({
              orderBy: vi.fn().mockReturnValue({
                limit: vi.fn().mockResolvedValue([]),
              }),
            }),
          }),
        } as never)
        .mockReturnValueOnce({
          from: vi.fn().mockReturnValue({
            where: vi.fn().mockResolvedValue([{ missingFee: '0', unassignedDriver: '0' }]),
          }),
        } as never)
        .mockReturnValueOnce({
          from: vi.fn().mockReturnValue({
            where: vi.fn().mockResolvedValue([{ count: '0' }]),
          }),
        } as never)
        .mockReturnValueOnce({
          from: vi.fn().mockReturnValue({
            orderBy: vi.fn().mockReturnValue({
              limit: vi.fn().mockResolvedValue([
                {
                  id: 'order-1',
                  total: '10.00',
                  status: 'completed',
                  createdAt,
                  contactName: 'Jane Smith',
                  orderType: 'pickup',
                },
              ]),
            }),
          }),
        } as never);

      const response = await getSummary();
      const result = await response.json();

      expect(result.data).toMatchObject({
        ordersToday: 2,
        pending: 1,
        preparing: 0,
        ready: 0,
        completedToday: 1,
        cancelledToday: 1,
        activeQueueTotal: 1,
      });
      expect(sqlWalk(todayWhere!).values).toContain(ORDER_STATUS.CANCELLED);
      expect(sqlWalk(statusWhere!).values).not.toContain(ORDER_STATUS.CANCELLED);
    });

    it('should handle empty results gracefully', async () => {
      mockSummaryQueries();

      const response = await getSummary();
      const result = await response.json();

      expect(response.status).toBe(200);
      expect(result.success).toBe(true);
      expect(result.data).toEqual({
        ordersToday: 0,
        pending: 0,
        preparing: 0,
        ready: 0,
        completedToday: 0,
        cancelledToday: 0,
        activeQueueTotal: 0,
        activeQueue: [],
        needsAttention: { missingFee: 0, unassignedDriver: 0, lowStock: 0 },
        recentOrders: [],
      });
    });

    it('should start all summary queries before awaiting any of them', async () => {
      const today = lazyDeferred<unknown[]>();
      const statuses = lazyDeferred<unknown[]>();
      const active = lazyDeferred<unknown[]>();
      const attention = lazyDeferred<unknown[]>();
      const lowStock = lazyDeferred<unknown[]>();
      const recent = lazyDeferred<unknown[]>();

      mockDb.select
        .mockReturnValueOnce({
          from: vi.fn().mockReturnValue({
            where: vi.fn().mockReturnValue(today),
          }),
        } as never)
        .mockReturnValueOnce({
          from: vi.fn().mockReturnValue({
            where: vi.fn().mockReturnValue({
              groupBy: vi.fn().mockReturnValue(statuses),
            }),
          }),
        } as never)
        .mockReturnValueOnce({
          from: vi.fn().mockReturnValue({
            where: vi.fn().mockReturnValue({
              orderBy: vi.fn().mockReturnValue({
                limit: vi.fn().mockReturnValue(active),
              }),
            }),
          }),
        } as never)
        .mockReturnValueOnce({
          from: vi.fn().mockReturnValue({
            where: vi.fn().mockReturnValue(attention),
          }),
        } as never)
        .mockReturnValueOnce({
          from: vi.fn().mockReturnValue({
            where: vi.fn().mockReturnValue(lowStock),
          }),
        } as never)
        .mockReturnValueOnce({
          from: vi.fn().mockReturnValue({
            orderBy: vi.fn().mockReturnValue({
              limit: vi.fn().mockReturnValue(recent),
            }),
          }),
        } as never);

      let settled = false;
      const responsePromise = getSummary().then((response) => {
        settled = true;
        return response;
      });

      await new Promise((resolve) => setTimeout(resolve, 0));
      expect(mockDb.select).toHaveBeenCalledTimes(6);
      expect(today.subscriptions).toBe(1);
      expect(statuses.subscriptions).toBe(1);
      expect(active.subscriptions).toBe(1);
      expect(attention.subscriptions).toBe(1);
      expect(lowStock.subscriptions).toBe(1);
      expect(recent.subscriptions).toBe(1);
      expect(settled).toBe(false);

      const createdAt = new Date();
      today.resolve([{ ordersToday: 3 }]);
      statuses.resolve([
        { status: 'pending', count: 2 },
        { status: 'preparing', count: 1 },
        { status: 'ready', count: 4 },
      ]);
      active.resolve([]);
      attention.resolve([{ missingFee: '1', unassignedDriver: '2' }]);
      lowStock.resolve([{ count: '3' }]);
      recent.resolve([
        {
          id: 'order-1',
          total: '25.99',
          status: 'completed',
          createdAt,
          contactName: 'Jane Smith',
          orderType: 'pickup',
        },
      ]);

      const response = await responsePromise;
      const result = await response.json();

      expect(response.status).toBe(200);
      expect(result.data).toEqual({
        ordersToday: 3,
        pending: 2,
        preparing: 1,
        ready: 4,
        completedToday: 0,
        cancelledToday: 0,
        activeQueueTotal: 7,
        activeQueue: [],
        needsAttention: { missingFee: 1, unassignedDriver: 2, lowStock: 3 },
        recentOrders: [
          {
            id: 'order-1',
            total: 25.99,
            status: 'completed',
            createdAt,
            contactName: 'Jane Smith',
            orderType: 'pickup',
          },
        ],
      });
    });
  });
});
