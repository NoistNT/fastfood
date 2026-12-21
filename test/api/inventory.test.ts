// Mock dependencies before imports
vi.mock('@/lib/auth/session');
vi.mock('@/lib/csrf', () => ({
  getCSRFTokenFromRequest: vi.fn().mockResolvedValue('token'),
  verifyCSRFToken: vi.fn().mockResolvedValue(true),
}));
vi.mock('@/lib/api-response');
vi.mock('@/db/drizzle');

import type { UserWithRoles } from '@/types/auth';

import { describe, expect, it, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

import { GET as getInventory, POST as adjustInventory } from '@/app/api/inventory/route';
import { getSession } from '@/lib/auth/session';
import { apiSuccess, apiError } from '@/lib/api-response';
import { db } from '@/db/drizzle';
import { sqlWalk } from '@/test/utils/sql-helpers';

const mockGetSession = vi.mocked(getSession);
const mockApiSuccess = vi.mocked(apiSuccess);
const mockApiError = vi.mocked(apiError);
const mockDb = vi.mocked(db);

const INVENTORY_ID = '550e8400-e29b-41d4-a716-446655440010';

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

describe('/api/inventory', () => {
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

    // Mock authentication
    mockGetSession.mockResolvedValue(mockUser);

    // Mock database operations
    mockDb.select.mockReturnValue({
      from: vi.fn().mockReturnValue({
        innerJoin: vi.fn().mockReturnValue({
          orderBy: vi.fn().mockResolvedValue([]),
          where: vi.fn().mockReturnValue({
            limit: vi.fn().mockResolvedValue([]),
          }),
        }),
      }),
    } as never);

    mockDb.execute.mockResolvedValue({ rows: [] } as never);
  });

  describe('GET /api/inventory', () => {
    it('should return 401 when user is not authenticated', async () => {
      mockGetSession.mockResolvedValue(null);

      const response = await getInventory();
      const result = await response.json();

      expect(response.status).toBe(401);
      expect(result.success).toBe(false);
      expect(result.error.code).toBe('UNAUTHORIZED');
    });

    it('should reject delivery accounts', async () => {
      mockGetSession.mockResolvedValue({
        ...mockUser,
        roles: [{ id: 3, name: 'delivery', description: 'Delivery driver' }],
      });

      const response = await getInventory();
      const result = await response.json();

      expect(response.status).toBe(403);
      expect(result.error.code).toBe('FORBIDDEN');
    });

    it('should return inventory items successfully', async () => {
      const mockInventory = [
        {
          id: 'inv-1',
          ingredientId: 1,
          ingredientName: 'Tomato Sauce',
          quantity: 50,
          minThreshold: 10,
          unit: 'kg',
          lastUpdated: new Date(),
        },
      ];

      mockDb.select.mockReturnValue({
        from: vi.fn().mockReturnValue({
          innerJoin: vi.fn().mockReturnValue({
            orderBy: vi.fn().mockResolvedValue(mockInventory),
          }),
        }),
      } as never);

      const response = await getInventory();
      const result = await response.json();

      expect(response.status).toBe(200);
      expect(result.success).toBe(true);
      expect(result.data).toEqual(mockInventory);
    });
  });

  describe('POST /api/inventory', () => {
    it('should return 401 when user is not authenticated', async () => {
      mockGetSession.mockResolvedValue(null);

      const request = new NextRequest('http://localhost:3000/api/inventory', {
        method: 'POST',
        body: JSON.stringify({
          inventoryId: INVENTORY_ID,
          quantity: 10,
          type: 'in',
        }),
      });

      const response = await adjustInventory(request);
      const result = await response.json();

      expect(response.status).toBe(401);
      expect(result.success).toBe(false);
      expect(result.error.code).toBe('UNAUTHORIZED');
    });

    it('should return 400 for malformed JSON bodies', async () => {
      const request = new NextRequest('http://localhost:3000/api/inventory', {
        method: 'POST',
        body: 'not-json',
      });

      const response = await adjustInventory(request);
      const result = await response.json();

      expect(response.status).toBe(400);
      expect(result.success).toBe(false);
      expect(result.error.code).toBe('VALIDATION_ERROR');
      expect(mockDb.execute).not.toHaveBeenCalled();
    });

    it('should validate required fields', async () => {
      const request = new NextRequest('http://localhost:3000/api/inventory', {
        method: 'POST',
        body: JSON.stringify({
          // Missing required fields
          quantity: 10,
        }),
      });

      const response = await adjustInventory(request);
      const result = await response.json();

      expect(response.status).toBe(400);
      expect(result.success).toBe(false);
      expect(result.error.code).toBe('VALIDATION_ERROR');
    });

    it('should reject a non-UUID inventory id as validation error', async () => {
      const request = new NextRequest('http://localhost:3000/api/inventory', {
        method: 'POST',
        body: JSON.stringify({
          inventoryId: 'not-a-uuid',
          quantity: 10,
          type: 'in',
        }),
      });

      const response = await adjustInventory(request);
      const result = await response.json();

      expect(response.status).toBe(400);
      expect(result.error.code).toBe('VALIDATION_ERROR');
      expect(mockDb.execute).not.toHaveBeenCalled();
    });

    it('should reject decimal quantities', async () => {
      const request = new NextRequest('http://localhost:3000/api/inventory', {
        method: 'POST',
        body: JSON.stringify({
          inventoryId: INVENTORY_ID,
          quantity: 2.5,
          type: 'in',
        }),
      });

      const response = await adjustInventory(request);
      const result = await response.json();

      expect(response.status).toBe(400);
      expect(result.error.code).toBe('VALIDATION_ERROR');
      expect(mockDb.execute).not.toHaveBeenCalled();
    });

    it('should validate movement type', async () => {
      const request = new NextRequest('http://localhost:3000/api/inventory', {
        method: 'POST',
        body: JSON.stringify({
          inventoryId: INVENTORY_ID,
          quantity: 10,
          type: 'invalid',
        }),
      });

      const response = await adjustInventory(request);
      const result = await response.json();

      expect(response.status).toBe(400);
      expect(result.success).toBe(false);
      expect(result.error.code).toBe('VALIDATION_ERROR');
      expect(result.error.message).toBe('Invalid movement type');
    });

    it('should return 404 when the atomic update matches no row', async () => {
      mockDb.execute.mockResolvedValue({ rows: [] } as never);

      const request = new NextRequest('http://localhost:3000/api/inventory', {
        method: 'POST',
        body: JSON.stringify({
          inventoryId: INVENTORY_ID,
          quantity: 10,
          type: 'in',
        }),
      });

      const response = await adjustInventory(request);
      const result = await response.json();

      expect(response.status).toBe(404);
      expect(result.success).toBe(false);
      expect(result.error.code).toBe('NOT_FOUND');
    });

    it('should adjust inventory and record the applied movement in one CTE', async () => {
      mockDb.execute.mockResolvedValue({
        rows: [
          {
            id: INVENTORY_ID,
            previous_quantity: 50,
            new_quantity: 60,
            adjustment: 10,
          },
        ],
      } as never);

      const request = new NextRequest('http://localhost:3000/api/inventory', {
        method: 'POST',
        body: JSON.stringify({
          inventoryId: INVENTORY_ID,
          quantity: 10,
          type: 'in',
          reason: '  Restock  ',
        }),
      });

      const response = await adjustInventory(request);
      const result = await response.json();

      expect(response.status).toBe(200);
      expect(result.success).toBe(true);
      expect(result.data).toEqual({
        inventoryId: INVENTORY_ID,
        previousQuantity: 50,
        newQuantity: 60,
        adjustment: 10,
      });
      expect(mockDb.execute).toHaveBeenCalledTimes(1);
      expect(mockDb.update).not.toHaveBeenCalled();
      expect(mockDb.insert).not.toHaveBeenCalled();

      const sql = sqlWalk(mockDb.execute.mock.calls[0][0]);
      expect(sql.text).toContain('FOR UPDATE');
      expect(sql.text).toContain('GREATEST');
      expect(sql.text).toContain('inventory_movements');
      expect(sql.text).toContain('new_quantity - previous_quantity');
      expect(sql.values).toEqual(expect.arrayContaining([10, 'in', 'Restock', mockUser.id]));
    });

    it('should report the clamped applied delta when stock would go negative', async () => {
      mockDb.execute.mockResolvedValue({
        rows: [
          {
            id: INVENTORY_ID,
            previous_quantity: 5,
            new_quantity: 0,
            adjustment: -5,
          },
        ],
      } as never);

      const request = new NextRequest('http://localhost:3000/api/inventory', {
        method: 'POST',
        body: JSON.stringify({
          inventoryId: INVENTORY_ID,
          quantity: -10,
          type: 'out',
        }),
      });

      const response = await adjustInventory(request);
      const result = await response.json();

      expect(response.status).toBe(200);
      expect(result.data).toEqual({
        inventoryId: INVENTORY_ID,
        previousQuantity: 5,
        newQuantity: 0,
        adjustment: -5,
      });
      const sql = sqlWalk(mockDb.execute.mock.calls[0][0]);
      expect(sql.text).toContain('new_quantity - previous_quantity');
      expect(sql.values).toEqual(expect.arrayContaining([-10, 'out', 'Manual out', mockUser.id]));
    });

    it('logs adjustment failures with the inventory correlation id and no raw message', async () => {
      const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
      mockDb.execute.mockRejectedValueOnce(new Error('db down secret'));
      const request = new NextRequest('http://localhost:3000/api/inventory', {
        method: 'POST',
        body: JSON.stringify({ inventoryId: INVENTORY_ID, quantity: 10, type: 'in' }),
      });
      const response = await adjustInventory(request);
      expect(response.status).toBe(500);
      expect(errorSpy).toHaveBeenCalledWith('[inventory] Inventory adjustment failed', {
        inventoryId: INVENTORY_ID,
        errorName: 'Error',
      });
      expect(JSON.stringify(errorSpy.mock.calls[0])).not.toContain('secret');
      errorSpy.mockRestore();
    });
  });
});
