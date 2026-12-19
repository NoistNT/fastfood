import { describe, expect, it, vi, beforeEach } from 'vitest';
import { NextRequest, NextResponse } from 'next/server';

vi.mock('@/lib/auth/guards', () => ({
  requireAdmin: vi.fn(),
}));
vi.mock('@/lib/csrf', () => ({
  getCSRFTokenFromRequest: vi.fn(),
  verifyCSRFToken: vi.fn(),
}));
vi.mock('@/lib/api-response');
vi.mock('@/db/drizzle', () => ({
  db: {
    select: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
    execute: vi.fn(),
  },
}));

import { PATCH, DELETE } from '@/app/api/ingredients/[id]/route';
import { requireAdmin } from '@/lib/auth/guards';
import { getCSRFTokenFromRequest, verifyCSRFToken } from '@/lib/csrf';
import { apiSuccess, apiError } from '@/lib/api-response';
import { db } from '@/db/drizzle';

const mockRequireAdmin = vi.mocked(requireAdmin);
const mockGetCSRFToken = vi.mocked(getCSRFTokenFromRequest);
const mockVerifyCSRFToken = vi.mocked(verifyCSRFToken);
const mockApiSuccess = vi.mocked(apiSuccess);
const mockApiError = vi.mocked(apiError);
const mockDb = vi.mocked(db);

const params = { params: Promise.resolve({ id: '1' }) };

function request(method: 'PATCH' | 'DELETE', body?: unknown) {
  return new NextRequest('http://localhost:3000/api/ingredients/1', {
    method,
    headers: { 'x-csrf-token': 'token' },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
}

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

describe('/api/ingredients/[id]', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockApiSuccess.mockImplementation((data) =>
      NextResponse.json({ success: true, data }, { status: 200 })
    );
    mockApiError.mockImplementation((code, message, options) =>
      NextResponse.json(
        { success: false, error: { code, message } },
        { status: options?.status ?? 500 }
      )
    );
    mockRequireAdmin.mockResolvedValue({ ok: true, user: { id: 'admin-1' } } as never);
    mockGetCSRFToken.mockResolvedValue('token');
    mockVerifyCSRFToken.mockResolvedValue(true);
    mockDb.execute.mockResolvedValue({ rows: [{ id: 1, inventory_updated: true }] } as never);
  });

  it('updates ingredient and inventory atomically for an admin', async () => {
    const response = await PATCH(
      request('PATCH', { name: 'Flour', unit: 'kg', price: '2.50', minThreshold: 8 }),
      params
    );

    expect(response.status).toBe(200);
    expect(mockDb.update).not.toHaveBeenCalled();
    expect(mockDb.execute).toHaveBeenCalledTimes(1);
    const sql = sqlWalk(mockDb.execute.mock.calls[0][0]);
    expect(sql.text).toContain('updated_ingredient');
    expect(sql.text).toContain('updated_inventory');
    expect(sql.text).toContain('min_threshold');
    expect(sql.values).toEqual(expect.arrayContaining(['Flour', 'kg', '2.50', 8, 1]));
  });

  it('returns 404 when the ingredient does not exist', async () => {
    mockDb.execute.mockResolvedValue({ rows: [{ id: null, inventory_updated: false }] } as never);

    const response = await PATCH(
      request('PATCH', { name: 'Flour', unit: 'kg', price: '2.50' }),
      params
    );
    expect(response.status).toBe(404);
  });

  it('rejects invalid ids, malformed JSON and non-admin callers', async () => {
    mockRequireAdmin.mockResolvedValue({ ok: false, reason: 'forbidden' });
    const denied = await PATCH(request('PATCH', {}), params);
    expect(denied.status).toBe(403);

    mockRequireAdmin.mockResolvedValue({ ok: true, user: { id: 'admin-1' } } as never);
    const invalid = await PATCH(request('PATCH', {}), {
      params: Promise.resolve({ id: 'abc' }),
    });
    expect(invalid.status).toBe(400);

    const decimalId = await PATCH(request('PATCH', {}), {
      params: Promise.resolve({ id: '1.5' }),
    });
    expect(decimalId.status).toBe(400);

    const malformed = await PATCH(
      new NextRequest('http://localhost:3000/api/ingredients/1', {
        method: 'PATCH',
        body: 'not-json',
      }),
      params
    );
    expect(malformed.status).toBe(400);
  });

  it('rejects out-of-range prices', async () => {
    const response = await PATCH(
      request('PATCH', { name: 'Flour', unit: 'kg', price: '999999999.99' }),
      params
    );
    expect(response.status).toBe(400);
    expect(mockDb.execute).not.toHaveBeenCalled();
  });

  it('blocks deleting an ingredient linked to a product', async () => {
    mockDb.execute.mockResolvedValue({
      rows: [{ deleted_id: null, ingredient_exists: true }],
    } as never);

    const response = await DELETE(request('DELETE'), params);
    expect(response.status).toBe(400);
    expect(mockDb.delete).not.toHaveBeenCalled();
    const sql = sqlWalk(mockDb.execute.mock.calls[0][0]);
    expect(sql.text).toContain('NOT EXISTS');
    expect(sql.text).toContain('deleted');
  });

  it('deletes an unlinked ingredient atomically', async () => {
    mockDb.execute.mockResolvedValue({
      rows: [{ deleted_id: 1, ingredient_exists: true }],
    } as never);

    const response = await DELETE(request('DELETE'), params);
    expect(response.status).toBe(200);
    expect(mockDb.delete).not.toHaveBeenCalled();
    expect(mockDb.execute).toHaveBeenCalledTimes(1);
  });

  it('returns 404 when deleting a missing ingredient', async () => {
    mockDb.execute.mockResolvedValue({
      rows: [{ deleted_id: null, ingredient_exists: false }],
    } as never);

    const response = await DELETE(request('DELETE'), params);
    expect(response.status).toBe(404);
  });
});
