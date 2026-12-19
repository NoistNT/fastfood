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
  statements.map((_, index) => {
    if (index === 0) return { rows: [] };
    if (index === 1) return [{ id: 'o1' }, { id: 'o2' }];
    if (index === 2) return [{ id: loserIdForBatch }];
    return [];
  })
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
    execute: (query: unknown) => ({ query }),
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
import { sqlWalk } from '@/test/utils/test-helpers';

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
      statements.map((_, index) => {
        if (index === 0) return { rows: [] };
        if (index === 1) return [{ id: 'o1' }, { id: 'o2' }];
        if (index === 2) return [{ id: loserIdForBatch }];
        return [];
      })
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
      selectQueues.push([winnerRow], [loserRow]);
      const response = await executeMerge(mergeRequest({ winnerId: WINNER_ID, loserId: LOSER_ID }));
      const body = await response.json();

      expect(response.status).toBe(200);
      expect(body.data.merged).toEqual({
        winnerId: WINNER_ID,
        loserId: LOSER_ID,
        ordersMoved: 2,
        fieldsFilled: ['phoneNumber', 'address', 'notes'],
      });
      expect(batchedStatements[0]).toHaveLength(4);
      const statements = batchedStatements[0] as {
        table?: unknown;
        op?: string;
        where?: unknown[];
        query?: unknown;
      }[];
      const lockSql = sqlWalk(statements[0].query);
      expect(lockSql.text).toContain('FOR UPDATE');
      expect(lockSql.text).toContain('ORDER BY');
      expect(statements[1]).toMatchObject({ table: orders, op: 'update' });
      expect(statements[2]).toMatchObject({ table: customers, op: 'update' });
      expect(statements[3]).toMatchObject({ table: customers, op: 'update' });
      for (const statement of statements.slice(1)) {
        const whereSql = sqlWalk(statement.where?.[0]);
        expect(whereSql.text).toContain('deleted_at');
        expect(whereSql.values).toEqual(expect.arrayContaining([WINNER_ID, LOSER_ID]));
      }
      const fillWhere = sqlWalk(statements[3].where?.[0]);
      expect(fillWhere.text).toContain('loser');
      const fillSql = sqlWalk(statements[3].where?.[0]);
      expect(fillSql.text).toContain('loser');
    });

    it('returns 404 when a concurrent merge retires the loser before the batch', async () => {
      selectQueues.push([winnerRow], [loserRow]);
      batchReturning.mockImplementation(async (statements: unknown[]) =>
        statements.map((_, index) => (index === 0 ? { rows: [] } : []))
      );
      const response = await executeMerge(mergeRequest({ winnerId: WINNER_ID, loserId: LOSER_ID }));
      expect(response.status).toBe(404);
    });
  });
});
