import { beforeEach, describe, expect, it, vi } from 'vitest';

interface SelectCall {
  table?: unknown;
  where?: unknown;
  limit?: number;
}

const selectQueues: unknown[][] = [];
const selectCalls: SelectCall[] = [];
const batchedStatements: unknown[][] = [];
const updateStatements: UpdateStatement[] = [];
let updateReturningRows: unknown[] = [];

interface UpdateStatement {
  table?: unknown;
  op?: string;
  values?: Record<string, unknown>;
  where?: unknown[];
  returning?: unknown;
}

function makeSelectBuilder(rows: unknown[]) {
  const call: SelectCall = {};
  selectCalls.push(call);
  const builder: Record<string, unknown> = {};
  builder.from = (table: unknown) => {
    call.table = table;
    return builder;
  };
  builder.where = (where: unknown) => {
    call.where = where;
    return builder;
  };
  builder.orderBy = () => builder;
  builder.limit = async (limit: number) => {
    call.limit = limit;
    return rows;
  };
  builder.then = (resolve: unknown, reject: unknown) =>
    Promise.resolve(rows).then(
      resolve as (value: unknown) => unknown,
      reject as (reason: unknown) => unknown
    );
  return builder;
}

function makeUpdateStatement(table: unknown) {
  const buildStatement = (values: Record<string, unknown>, where: unknown[]) => {
    const statement: UpdateStatement = {
      table,
      op: 'update',
      values,
      where,
    };
    Object.assign(statement, {
      then: (resolve: unknown, reject: unknown) =>
        Promise.resolve(updateReturningRows).then(
          resolve as (value: unknown) => unknown,
          reject as (reason: unknown) => unknown
        ),
    });
    return statement;
  };

  return {
    set: (values: Record<string, unknown>) => ({
      where: (...where: unknown[]) => {
        const statement = buildStatement(values, where);
        updateStatements.push(statement);
        Object.assign(statement, {
          returning: (...returning: unknown[]) => {
            const returned = { ...statement, returning };
            updateStatements[updateStatements.length - 1] = returned;
            return Object.assign(returned, {
              then: (resolve: unknown, reject: unknown) =>
                Promise.resolve(updateReturningRows).then(
                  resolve as (value: unknown) => unknown,
                  reject as (reason: unknown) => unknown
                ),
            });
          },
        });
        return statement;
      },
    }),
  };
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
    update: (table: unknown) => makeUpdateStatement(table),
    execute: (query: unknown) => ({ query }),
    batch: async (statements: unknown[]) => {
      batchedStatements.push(statements);
      return batchReturning(statements);
    },
  },
}));

import { customers, orders } from '@/db/schema';
import {
  archiveCustomer,
  CustomerMergeSelfError,
  mergeCustomers,
  previewCustomerMerge,
} from '@/modules/customers/customers';
import { sqlWalk } from '@/test/utils/sql-helpers';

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

describe('customers merge lifecycle', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    selectQueues.length = 0;
    selectCalls.length = 0;
    batchedStatements.length = 0;
    updateStatements.length = 0;
    updateReturningRows = [];
    loserIdForBatch = LOSER_ID;
    batchReturning.mockImplementation(async (statements: unknown[]) =>
      statements.map((_, index) => {
        if (index === 0) return { rows: [] };
        if (index === 1) return [{ id: 'o1' }, { id: 'o2' }];
        if (index === 2) return [{ id: loserIdForBatch }];
        return [];
      })
    );
  });

  describe('previewCustomerMerge', () => {
    it('rejects merging a customer into themselves without querying', async () => {
      await expect(previewCustomerMerge(WINNER_ID, WINNER_ID)).rejects.toBeInstanceOf(
        CustomerMergeSelfError
      );
      expect(selectCalls).toHaveLength(0);
    });

    it('returns null when either contact is missing or no longer live', async () => {
      selectQueues.push([winnerRow], []);
      await expect(previewCustomerMerge(WINNER_ID, LOSER_ID)).resolves.toBeNull();
      selectQueues.push([], [loserRow]);
      await expect(previewCustomerMerge(WINNER_ID, LOSER_ID)).resolves.toBeNull();
      expect(selectCalls).toHaveLength(4);
      expect(batchedStatements).toHaveLength(0);
    });

    it('looks up only live contacts', async () => {
      selectQueues.push([winnerRow], []);
      await previewCustomerMerge(WINNER_ID, LOSER_ID);

      expect(selectCalls).toHaveLength(2);
      for (const [index, call] of selectCalls.entries()) {
        const whereSql = sqlWalk(call.where);
        expect(call.table).toBe(customers);
        expect(whereSql.text).toContain('deleted_at');
        expect(whereSql.values).toContain(index === 0 ? WINNER_ID : LOSER_ID);
      }
    });

    it('previews orders moving and empty contact fields being filled', async () => {
      selectQueues.push([winnerRow], [loserRow], [{ value: 2 }]);
      const preview = await previewCustomerMerge(WINNER_ID, LOSER_ID);

      expect(preview).toEqual({
        winner: { id: WINNER_ID, name: 'Ana Real' },
        loser: { id: LOSER_ID, name: 'Ana Dupe' },
        ordersMoving: 2,
        fieldsFilling: ['phoneNumber', 'address', 'notes'],
      });
      expect(selectCalls[2].table).toBe(orders);
      const countWhere = sqlWalk(selectCalls[2].where);
      expect(countWhere.values).toContain(LOSER_ID);
    });

    it('fills only empty winner fields', async () => {
      selectQueues.push(
        [{ ...winnerRow, phoneNumber: '54900', notes: 'already' }],
        [loserRow],
        [{ value: 0 }]
      );

      const preview = await previewCustomerMerge(WINNER_ID, LOSER_ID);

      expect(preview?.ordersMoving).toBe(0);
      expect(preview?.fieldsFilling).toEqual(['address']);
    });
  });

  describe('mergeCustomers', () => {
    it('rejects merging a customer into themselves without querying', async () => {
      await expect(
        mergeCustomers({ winnerId: WINNER_ID, loserId: WINNER_ID })
      ).rejects.toBeInstanceOf(CustomerMergeSelfError);
      expect(selectCalls).toHaveLength(0);
      expect(batchedStatements).toHaveLength(0);
    });

    it('returns null when either contact is missing or retired', async () => {
      selectQueues.push([winnerRow], []);
      await expect(mergeCustomers({ winnerId: WINNER_ID, loserId: LOSER_ID })).resolves.toBeNull();
      selectQueues.push([], [loserRow]);
      await expect(mergeCustomers({ winnerId: WINNER_ID, loserId: LOSER_ID })).resolves.toBeNull();
      expect(batchedStatements).toHaveLength(0);
    });

    it('moves orders, fills contact fields, and retires the loser', async () => {
      selectQueues.push([winnerRow], [loserRow]);
      const result = await mergeCustomers({ winnerId: WINNER_ID, loserId: LOSER_ID });

      expect(result).toEqual({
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
        values?: Record<string, unknown>;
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
      expect(fillWhere.text).toContain('deleted_at = now()');
      for (const field of ['phoneNumber', 'address', 'notes']) {
        const fillSql = sqlWalk(statements[3].values?.[field]);
        expect(fillSql.text).toContain('COALESCE');
        expect(fillSql.values).toContain(LOSER_ID);
      }
    });

    it('does not overwrite fields the winner already has', async () => {
      selectQueues.push(
        [
          {
            ...winnerRow,
            phoneNumber: '54900',
            address: null,
            notes: 'already',
          },
        ],
        [loserRow]
      );

      const result = await mergeCustomers({ winnerId: WINNER_ID, loserId: LOSER_ID });

      expect(result?.fieldsFilled).toEqual(['address']);
      const statements = batchedStatements[0] as { values?: Record<string, unknown> }[];
      expect(statements).toHaveLength(4);
      expect(statements[3].values).toHaveProperty('address');
      expect(statements[3].values).not.toHaveProperty('phoneNumber');
      expect(statements[3].values).not.toHaveProperty('notes');
    });

    it('runs only lock, order move and retirement when no fields need filling', async () => {
      selectQueues.push(
        [
          {
            ...winnerRow,
            phoneNumber: '54900',
            address: 'Calle 0',
            notes: 'already',
          },
        ],
        [loserRow]
      );

      const result = await mergeCustomers({ winnerId: WINNER_ID, loserId: LOSER_ID });

      expect(result?.fieldsFilled).toEqual([]);
      expect(batchedStatements[0]).toHaveLength(3);
    });

    it('returns null when a concurrent merge retires the loser before the batch', async () => {
      selectQueues.push([winnerRow], [loserRow]);
      batchReturning.mockImplementation(async (statements: unknown[]) =>
        statements.map((_, index) => (index === 0 ? { rows: [] } : []))
      );

      await expect(mergeCustomers({ winnerId: WINNER_ID, loserId: LOSER_ID })).resolves.toBeNull();
    });
  });

  describe('archiveCustomer', () => {
    it('soft-deletes a live customer by id', async () => {
      updateReturningRows = [{ id: WINNER_ID }];

      await expect(archiveCustomer(WINNER_ID)).resolves.toBe(true);

      const statement = updateStatements.at(-1);
      expect(statement).toMatchObject({ table: customers, op: 'update' });
      expect(statement?.values?.deletedAt).toBeInstanceOf(Date);
      expect(statement?.values?.updatedAt).toBeInstanceOf(Date);
      const whereSql = sqlWalk(statement?.where?.[0]);
      expect(whereSql.text).toContain('deleted_at');
      expect(whereSql.values).toContain(WINNER_ID);
    });

    it('returns false when the customer is missing or already deleted', async () => {
      updateReturningRows = [];

      await expect(archiveCustomer(WINNER_ID)).resolves.toBe(false);
    });
  });
});
