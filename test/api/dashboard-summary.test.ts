// Mock dependencies before imports
vi.mock('@/lib/auth/session');
vi.mock('@/lib/api-response');
vi.mock('@/db/drizzle');

import type { UserWithRoles } from '@/types/auth';

import { describe, expect, it, vi, beforeEach } from 'vitest';

import { GET as getSummary } from '@/app/api/dashboard/summary/route';
import { getSession } from '@/lib/auth/session';
import { apiSuccess, apiError } from '@/lib/api-response';
import { db } from '@/db/drizzle';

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
        { id: 'order-1', total: '25.99', status: 'completed', createdAt: new Date() },
        { id: 'order-2', total: '15.50', status: 'pending', createdAt: new Date() },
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
        activeQueue: mockActiveQueue,
        needsAttention: { missingFee: 1, unassignedDriver: 2, lowStock: 3 },
        recentOrders: [
          {
            id: 'order-1',
            total: 25.99,
            status: 'completed',
            createdAt: mockRecentOrders[0].createdAt,
          },
          {
            id: 'order-2',
            total: 15.5,
            status: 'pending',
            createdAt: mockRecentOrders[1].createdAt,
          },
        ],
      });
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
        activeQueue: [],
        needsAttention: { missingFee: 0, unassignedDriver: 0, lowStock: 0 },
        recentOrders: [],
      });
    });
  });
});
