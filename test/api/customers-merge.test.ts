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

const selectQueues: unknown[][] = [];
const batchedStatements: unknown[][] = [];

function makeSelectBuilder(rows: unknown[]) {
  const builder: Record<string, unknown> = {};
  builder.from = () => builder;
  builder.where = () => builder;
  builder.limit = async () => rows;
  builder.then = (resolve: unknown, reject: unknown) =>
    Promise.resolve(rows).then(
      resolve as (value: unknown) => unknown,
      reject as (reason: unknown) => unknown
    );
  return builder;
}

let loserIdForBatch = '';
const batchReturning = vi.fn(async (statements: unknown[]) =>
  statements.map((_, index) => (index === statements.length - 1 ? [{ id: loserIdForBatch }] : []))
);

vi.mock('@/db/drizzle', () => ({
  db: {
    select: () => makeSelectBuilder(selectQueues.shift() ?? []),
    update: (table: unknown) => ({
      set: (values: unknown) => ({
        where: (...where: unknown[]) => ({
          table,
          op: 'update',
          values,
          where,
          returning: (...returning: unknown[]) => ({
            table,
            op: 'update',
            values,
            where,
            returning,
          }),
        }),
      }),
    }),
    batch: async (statements: unknown[]) => {
      batchedStatements.push(statements);
      return batchReturning(statements);
    },
  },
}));

import { customers, orders } from '@/db/schema';
import { GET as previewMerge, POST as executeMerge } from '@/app/api/customers/merge/route';
import { requireAdmin } from '@/lib/auth/guards';
import { getCSRFTokenFromRequest, verifyCSRFToken } from '@/lib/csrf';
import { apiSuccess, apiError } from '@/lib/api-response';

const mockRequireAdmin = vi.mocked(requireAdmin);
const mockGetCSRFToken = vi.mocked(getCSRFTokenFromRequest);
const mockVerifyCSRFToken = vi.mocked(verifyCSRFToken);
const mockApiSuccess = vi.mocked(apiSuccess);
const mockApiError = vi.mocked(apiError);

const WINNER_ID = '550e8400-e29b-41d4-a716-446655440001';
const LOSER_ID = '550e8400-e29b-41d4-a716-446655440002';

const winnerRow = {
  id: WINNER_ID,
  name: 'Ana Real',
  phoneNumber: null,
  address: null,
  notes: null,
};
const loserRow = {
  id: LOSER_ID,
  name: 'Ana Dupe',
  phoneNumber: '54911',
  address: 'Calle 1',
  notes: 'Portón verde',
};

function previewRequest(winnerId: string, loserId: string) {
  return new NextRequest(
    `http://localhost:3000/api/customers/merge?winnerId=${winnerId}&loserId=${loserId}`
  );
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

function mergeRequest(body: unknown) {
  return new NextRequest('http://localhost:3000/api/customers/merge', {
    method: 'POST',
    body: JSON.stringify(body),
  });
}

describe('/api/customers/merge', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    selectQueues.length = 0;
    batchedStatements.length = 0;
    loserIdForBatch = LOSER_ID;
    batchReturning.mockImplementation(async (statements: unknown[]) =>
      statements.map((_, index) =>
        index === statements.length - 1 ? [{ id: loserIdForBatch }] : []
      )
    );

    mockApiSuccess.mockImplementation((data, options) =>
      NextResponse.json(
        { success: true, data, meta: { timestamp: new Date().toISOString() } },
        { status: options?.status ?? 200 }
      )
    );
    mockApiError.mockImplementation((code, message, options) =>
      NextResponse.json(
        { success: false, error: { code, message }, meta: { timestamp: new Date().toISOString() } },
        { status: options?.status ?? 500 }
      )
    );
    mockRequireAdmin.mockResolvedValue({ ok: true, user: { id: 'admin-1' } } as never);
    mockGetCSRFToken.mockResolvedValue('token');
    mockVerifyCSRFToken.mockResolvedValue(true);
  });

  describe('GET preview', () => {
    it('requires admin', async () => {
      mockRequireAdmin.mockResolvedValue({ ok: false, reason: 'forbidden' });
      const response = await previewMerge(previewRequest(WINNER_ID, LOSER_ID));
      expect(response.status).toBe(403);
    });

    it('rejects malformed ids', async () => {
      const response = await previewMerge(previewRequest('bad', LOSER_ID));
      expect(response.status).toBe(400);
    });

    it('rejects merging a customer into themselves', async () => {
      const response = await previewMerge(previewRequest(WINNER_ID, WINNER_ID));
      expect(response.status).toBe(400);
    });

    it('returns 404 when a customer is not live', async () => {
      selectQueues.push([winnerRow], []);
      const response = await previewMerge(previewRequest(WINNER_ID, LOSER_ID));
      expect(response.status).toBe(404);
    });

    it('previews orders moving and empty contact fields being filled', async () => {
      selectQueues.push([winnerRow], [loserRow], [{ value: 2 }]);
      const response = await previewMerge(previewRequest(WINNER_ID, LOSER_ID));
      const body = await response.json();

      expect(response.status).toBe(200);
      expect(body.data).toEqual({
        winner: { id: WINNER_ID, name: 'Ana Real' },
        loser: { id: LOSER_ID, name: 'Ana Dupe' },
        ordersMoving: 2,
        fieldsFilling: ['phoneNumber', 'address', 'notes'],
      });
    });
  });

  describe('POST execute', () => {
    it('requires admin', async () => {
      mockRequireAdmin.mockResolvedValue({ ok: false, reason: 'unauthorized' });
      const response = await executeMerge(mergeRequest({ winnerId: WINNER_ID, loserId: LOSER_ID }));
      expect(response.status).toBe(401);
    });

    it('requires a valid CSRF token', async () => {
      mockVerifyCSRFToken.mockResolvedValue(false);
      const response = await executeMerge(mergeRequest({ winnerId: WINNER_ID, loserId: LOSER_ID }));
      expect(response.status).toBe(403);
    });

    it('moves orders, fills contact fields, and retires the loser', async () => {
      selectQueues.push([winnerRow], [loserRow], [{ value: 3 }]);
      const response = await executeMerge(mergeRequest({ winnerId: WINNER_ID, loserId: LOSER_ID }));
      const body = await response.json();

      expect(response.status).toBe(200);
      expect(body.data.merged).toEqual({
        winnerId: WINNER_ID,
        loserId: LOSER_ID,
        ordersMoved: 3,
        fieldsFilled: ['phoneNumber', 'address', 'notes'],
      });
      expect(batchedStatements[0]).toHaveLength(3);
      const statements = batchedStatements[0] as {
        table: unknown;
        op: string;
        where: unknown[];
      }[];
      expect(statements[0]).toMatchObject({ table: orders, op: 'update' });
      expect(statements[1]).toMatchObject({ table: customers, op: 'update' });
      expect(statements[2]).toMatchObject({ table: customers, op: 'update' });
      for (const statement of statements) {
        const whereSql = sqlWalk(statement.where[0]);
        expect(whereSql.text).toContain('deleted_at');
        expect(whereSql.values).toEqual(expect.arrayContaining([WINNER_ID, LOSER_ID]));
      }
    });

    it('returns 404 when a concurrent merge retires the loser before the batch', async () => {
      selectQueues.push([winnerRow], [loserRow], [{ value: 3 }]);
      batchReturning.mockImplementation(async (statements: unknown[]) => statements.map(() => []));
      const response = await executeMerge(mergeRequest({ winnerId: WINNER_ID, loserId: LOSER_ID }));
      expect(response.status).toBe(404);
    });
  });
});
