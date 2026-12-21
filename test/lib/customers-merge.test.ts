import { beforeEach, describe, expect, it, vi } from 'vitest';

const selectCalls: { table?: unknown; where?: unknown; limit?: number }[] = [];
let winnerRow: Record<string, unknown> | null = null;
let loserRow: Record<string, unknown> | null = null;
let winnerAddressRows: Record<string, unknown>[] = [];
let loserAddressRows: Record<string, unknown>[] = [];
let orderCount = 2;
const batchedStatements: unknown[][] = [];
let batchReturning = vi.fn();

function makeSelectBuilder() {
  const call: { table?: unknown; where?: unknown; limit?: number } = {};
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
    return resolveRows(call);
  };
  builder.then = (resolve: unknown, reject: unknown) =>
    Promise.resolve(resolveRows(call)).then(
      resolve as (value: unknown) => unknown,
      reject as (reason: unknown) => unknown
    );
  return builder;
}

function resolveRows(call: { table?: unknown; where?: unknown }): unknown[] {
  if (call.table === orders) return [{ value: orderCount }];
  const whereSql = sqlWalk(call.where);
  const hasWinner = whereSql.values.includes(WINNER_ID);
  const hasLoser = whereSql.values.includes(LOSER_ID);
  if (call.table === customerAddresses) {
    if (hasWinner) return winnerAddressRows;
    if (hasLoser) return loserAddressRows;
    return [];
  }
  if (call.table === customers) {
    if (hasWinner) return winnerRow ? [winnerRow] : [];
    if (hasLoser) return loserRow ? [loserRow] : [];
  }
  return [];
}

function makeUpdateStatement(table: unknown) {
  return {
    set: (values: Record<string, unknown>) => ({
      where: (...where: unknown[]) => {
        const statement = { table, op: 'update', values, where };
        return Object.assign(statement, {
          returning: (...returning: unknown[]) => ({ ...statement, returning }),
        });
      },
    }),
  };
}

vi.mock('@/db/drizzle', () => ({
  db: {
    select: () => makeSelectBuilder(),
    update: (table: unknown) => makeUpdateStatement(table),
    delete: (table: unknown) => ({
      where: (...where: unknown[]) => ({ table, op: 'delete', where }),
    }),
    execute: (query: unknown) => ({ query }),
    batch: async (statements: unknown[]) => {
      batchedStatements.push(statements);
      return batchReturning(statements);
    },
  },
}));

import { customerAddresses, customers, orders } from '@/db/schema';
import {
  CustomerMergeSelfError,
  mergeCustomers,
  previewCustomerMerge,
} from '@/modules/customers/customers';
import { sqlWalk } from '@/test/utils/sql-helpers';

const WINNER_ID = '550e8400-e29b-41d4-a716-446655440001';
const LOSER_ID = '550e8400-e29b-41d4-a716-446655440002';

const baseWinner = {
  id: WINNER_ID,
  name: 'Ana Real',
  phoneNumber: null,
  pendingDirections: null,
  addressesRevision: 0,
};
const baseLoser = {
  id: LOSER_ID,
  name: 'Ana Dupe',
  phoneNumber: '54911',
  pendingDirections: null,
  addressesRevision: 0,
};

const winnerAddress = {
  id: 'wa1',
  customerId: WINNER_ID,
  address: 'Calle 0',
  directions: '',
  isDefault: true,
};
const loserAddress = {
  id: 'la1',
  customerId: LOSER_ID,
  address: 'Calle 1',
  directions: 'Portón verde',
  isDefault: true,
};
const loserDuplicateAddress = {
  id: 'la2',
  customerId: LOSER_ID,
  address: 'calle 0',
  directions: 'duplicate',
  isDefault: false,
};

describe('customers merge module', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    selectCalls.length = 0;
    batchedStatements.length = 0;
    orderCount = 2;
    winnerRow = baseWinner;
    loserRow = baseLoser;
    winnerAddressRows = [{ ...winnerAddress }];
    loserAddressRows = [{ ...loserAddress }, { ...loserDuplicateAddress }];
    batchReturning = vi.fn(async (statements: unknown[]) =>
      statements.map((_, index) => {
        if (index === 0) return { rows: [] };
        if (index === 1) return { rows: [{ ok: 1 }] };
        if (index === 2) return [{ id: 'o1' }, { id: 'o2' }];
        if (index === 3) return [{ id: LOSER_ID }];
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
      loserRow = null;
      await expect(previewCustomerMerge(WINNER_ID, LOSER_ID)).resolves.toBeNull();
      winnerRow = null;
      loserRow = baseLoser;
      await expect(previewCustomerMerge(WINNER_ID, LOSER_ID)).resolves.toBeNull();
      expect(batchedStatements).toHaveLength(0);
    });

    it('looks up only live contacts and their saved addresses', async () => {
      await previewCustomerMerge(WINNER_ID, LOSER_ID);

      const baseCalls = selectCalls.filter((call) => call.table === customers);
      expect(baseCalls).toHaveLength(2);
      for (const [index, call] of baseCalls.entries()) {
        const whereSql = sqlWalk(call.where);
        expect(whereSql.text).toContain('deleted_at');
        expect(whereSql.values).toContain(index === 0 ? WINNER_ID : LOSER_ID);
      }
      expect(selectCalls.filter((call) => call.table === customerAddresses)).toHaveLength(2);
    });

    it('previews orders moving, empty phone filling, and saved address combination', async () => {
      const preview = await previewCustomerMerge(WINNER_ID, LOSER_ID);

      expect(preview).toEqual({
        winner: { id: WINNER_ID, name: 'Ana Real' },
        loser: { id: LOSER_ID, name: 'Ana Dupe' },
        ordersMoving: 2,
        fieldsFilling: ['phoneNumber', 'addresses'],
      });
      expect(selectCalls.some((call) => call.table === orders)).toBe(true);
    });

    it('omits fields already present on the winner and duplicate addresses', async () => {
      winnerRow = { ...baseWinner, phoneNumber: '54900' };
      const preview = await previewCustomerMerge(WINNER_ID, LOSER_ID);
      expect(preview?.fieldsFilling).toEqual(['addresses']);

      winnerRow = { ...baseWinner, phoneNumber: '54900' };
      loserAddressRows = [{ ...loserDuplicateAddress }];
      const duplicateOnly = await previewCustomerMerge(WINNER_ID, LOSER_ID);
      expect(duplicateOnly?.fieldsFilling).toEqual([]);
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
      loserRow = null;
      await expect(mergeCustomers({ winnerId: WINNER_ID, loserId: LOSER_ID })).resolves.toBeNull();
      expect(batchedStatements).toHaveLength(0);
    });

    it('moves orders, fills phone, combines deduped addresses, and retires the loser', async () => {
      const result = await mergeCustomers({ winnerId: WINNER_ID, loserId: LOSER_ID });

      expect(result).toEqual({
        winnerId: WINNER_ID,
        loserId: LOSER_ID,
        ordersMoved: 2,
        fieldsFilled: ['phoneNumber', 'addresses'],
      });
      const statements = batchedStatements[0] as {
        table?: unknown;
        op?: string;
        where?: unknown[];
        values?: Record<string, unknown>;
        query?: unknown;
      }[];
      expect(statements).toHaveLength(7);
      const lockSql = sqlWalk(statements[0].query);
      expect(lockSql.text).toContain('FOR UPDATE');
      expect(lockSql.text).toContain('ORDER BY');
      const guardSql = sqlWalk(statements[1].query);
      expect(guardSql.text).toContain('addresses_revision');
      expect(guardSql.values).toEqual(expect.arrayContaining([WINNER_ID, LOSER_ID]));
      expect(statements[2]).toMatchObject({ table: orders, op: 'update' });
      expect(statements[3]).toMatchObject({ table: customers, op: 'update' });
      const fillSql = sqlWalk(statements[4].values?.phoneNumber);
      expect(fillSql.text).toContain('COALESCE');
      expect(fillSql.values).toContain(LOSER_ID);

      expect(statements[5]).toMatchObject({ table: customerAddresses, op: 'delete' });
      const deleteSql = sqlWalk(statements[5].where?.[0]);
      expect(deleteSql.values).toEqual(expect.arrayContaining([LOSER_ID, 'la2']));
      expect(deleteSql.text).toContain('deleted_at = now()');

      expect(statements[6]).toMatchObject({
        table: customerAddresses,
        op: 'update',
        values: expect.objectContaining({ customerId: WINNER_ID, isDefault: false }),
      });
      const moveSql = sqlWalk(statements[6].where?.[0]);
      expect(moveSql.values).toEqual(expect.arrayContaining([LOSER_ID, 'la1']));
    });

    it('keeps one usual address when the winner has no saved addresses', async () => {
      winnerAddressRows = [];
      winnerRow = { ...baseWinner, phoneNumber: '54900' };
      await mergeCustomers({ winnerId: WINNER_ID, loserId: LOSER_ID });

      const statements = batchedStatements[0] as {
        table?: unknown;
        op?: string;
        values?: Record<string, unknown>;
        where?: unknown[];
      }[];
      const setUsual = statements.find(
        (statement) =>
          statement.table === customerAddresses &&
          statement.op === 'update' &&
          statement.values?.isDefault === true
      );
      expect(setUsual).toBeTruthy();
      const whereSql = sqlWalk(setUsual?.where?.[0]);
      expect(whereSql.values).toEqual(expect.arrayContaining(['la1', WINNER_ID]));
      expect(statements.some((statement) => statement.op === 'delete')).toBe(false);
    });

    it('combines unique loser addresses when the winner already has a phone', async () => {
      winnerRow = { ...baseWinner, phoneNumber: '54900' };
      const result = await mergeCustomers({ winnerId: WINNER_ID, loserId: LOSER_ID });

      expect(result?.fieldsFilled).toEqual(['addresses']);
      const statements = batchedStatements[0] as {
        table?: unknown;
        values?: Record<string, unknown>;
      }[];
      expect(
        statements.some(
          (statement) => statement.table === customers && statement.values?.phoneNumber
        )
      ).toBe(false);
      expect(
        statements.some(
          (statement) =>
            statement.table === customerAddresses && statement.values?.customerId === WINNER_ID
        )
      ).toBe(true);
    });

    it('runs only lock, order move and retirement when there is nothing to fill or move', async () => {
      winnerRow = { ...baseWinner, phoneNumber: '54900' };
      loserAddressRows = [];

      const result = await mergeCustomers({ winnerId: WINNER_ID, loserId: LOSER_ID });

      expect(result?.fieldsFilled).toEqual([]);
      expect(batchedStatements[0]).toHaveLength(4);
    });

    it('returns null when a concurrent merge retires the loser before the batch', async () => {
      batchReturning.mockImplementation(async () => {
        loserRow = null;
        throw Object.assign(new Error('division by zero'), { code: '22012' });
      });

      await expect(mergeCustomers({ winnerId: WINNER_ID, loserId: LOSER_ID })).resolves.toBeNull();
      expect(batchedStatements).toHaveLength(1);
    });

    it('replans moved addresses after a concurrent revision conflict', async () => {
      winnerAddressRows = [];
      winnerRow = { ...baseWinner, phoneNumber: '54900' };
      loserRow = { ...baseLoser, phoneNumber: '54900' };
      loserAddressRows = [{ ...loserAddress }, { ...loserDuplicateAddress }];
      batchReturning.mockImplementationOnce(async () => {
        loserRow = { ...baseLoser, phoneNumber: '54900', addressesRevision: 1 };
        loserAddressRows = [
          ...loserAddressRows,
          {
            id: 'la3',
            customerId: LOSER_ID,
            address: 'Calle 3',
            directions: 'Timbre 3',
            isDefault: false,
          },
        ];
        throw Object.assign(new Error('division by zero'), { code: '22012' });
      });

      const result = await mergeCustomers({ winnerId: WINNER_ID, loserId: LOSER_ID });

      expect(result).toEqual({
        winnerId: WINNER_ID,
        loserId: LOSER_ID,
        ordersMoved: 2,
        fieldsFilled: ['addresses'],
      });
      expect(batchedStatements).toHaveLength(2);
      const retryStatements = batchedStatements[1] as {
        query?: unknown;
        table?: unknown;
        op?: string;
        values?: Record<string, unknown>;
        where?: unknown[];
      }[];
      const retryGuard = sqlWalk(retryStatements[1].query);
      expect(retryGuard.values).toEqual(expect.arrayContaining([WINNER_ID, 0, LOSER_ID, 1]));
      const moveStatement = retryStatements.find(
        (statement) =>
          statement.table === customerAddresses &&
          statement.op === 'update' &&
          (Array.isArray(statement.values) || statement.values?.customerId === WINNER_ID)
      );
      expect(moveStatement).toBeTruthy();
      const moveSql = sqlWalk(moveStatement?.where?.[0]);
      expect(moveSql.values).toEqual(expect.arrayContaining([LOSER_ID, 'la1', 'la3']));
    });

    it('keeps the concurrent winner usual address instead of promoting a moved loser address', async () => {
      winnerAddressRows = [];
      loserRow = { ...baseLoser, phoneNumber: '54900' };
      batchReturning.mockImplementationOnce(async () => {
        winnerAddressRows = [{ ...winnerAddress }];
        winnerRow = { ...baseWinner, phoneNumber: '54900', addressesRevision: 1 };
        throw Object.assign(new Error('division by zero'), { code: '22012' });
      });

      await mergeCustomers({ winnerId: WINNER_ID, loserId: LOSER_ID });

      expect(batchedStatements).toHaveLength(2);
      const retryStatements = batchedStatements[1] as {
        table?: unknown;
        op?: string;
        values?: Record<string, unknown>;
        where?: unknown[];
      }[];
      expect(
        retryStatements.some(
          (statement) =>
            statement.table === customerAddresses &&
            statement.op === 'update' &&
            statement.values?.isDefault === true
        )
      ).toBe(false);
      const moveStatement = retryStatements.find(
        (statement) =>
          statement.table === customerAddresses &&
          statement.op === 'update' &&
          statement.values?.customerId === WINNER_ID
      );
      expect(moveStatement?.values).toMatchObject({ isDefault: false });
    });
  });
});
