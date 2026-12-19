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

function sqlWalk(query: unknown): { text: string; values: unknown[] } {
  const parts: string[] = [];
  const values: unknown[] = [];
  const walk = (node: unknown) => {
    if (node === undefined || node === null) return;
    if (typeof node === 'string' || typeof node === 'number' || typeof node === 'boolean') {
      values.push(node);
      return;
    }
    if (Array.isArray(node)) {
      node.forEach(walk);
      return;
    }
    if (typeof node === 'object') {
      const record = node as Record<string, unknown>;
      if ('queryChunks' in record) {
        walk(record.queryChunks);
        return;
      }
      const nameSymbol = Symbol.for('drizzle:Name');
      if (nameSymbol in record && typeof record[nameSymbol] === 'string') {
        parts.push(record[nameSymbol]);
      }
      if (typeof record.name === 'string') parts.push(record.name);
      if ('encoder' in record && 'value' in record) {
        values.push(record.value);
        return;
      }
      if (Array.isArray(record.value)) {
        record.value.forEach((entry) => {
          if (typeof entry === 'string') parts.push(entry);
        });
      } else if ('value' in record) {
        values.push(record.value);
      }
    }
  };
  walk(query);
  return { text: parts.join(' '), values };
}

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
    } as any);

    mockDb.execute.mockResolvedValue({ rows: [] } as any);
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
      } as any);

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
      mockDb.execute.mockResolvedValue({ rows: [] } as any);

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
      } as any);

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
      expect(sql.values).toEqual(expect.arrayContaining([10, 'in', 'Restock']));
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
      } as any);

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
      expect(sql.values).toEqual(expect.arrayContaining([-10, 'out', 'Manual out']));
    });
  });
});
