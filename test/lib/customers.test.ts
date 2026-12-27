import { beforeEach, describe, expect, it, vi } from 'vitest';

const selectQueues: unknown[][] = [];
const selectCalls: { table?: unknown; where?: unknown }[] = [];
const insertCalls: { table: unknown; values: unknown }[] = [];
const updateCalls: { table: unknown; values: unknown; where?: unknown }[] = [];
const deleteCalls: { table: unknown; where?: unknown }[] = [];
const executeCalls: unknown[] = [];
let batchCalls: unknown[][] = [];
let batchResults: unknown[][] = [];
let insertError: unknown = null;
let batchConflictCount = 0;
let updateReturning: unknown[] = [];

function makeSelectBuilder(rows: unknown[]) {
  const call: { table?: unknown; where?: unknown } = {};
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
  builder.limit = async () => rows;
  builder.then = (resolve: unknown, reject: unknown) =>
    Promise.resolve(rows).then(
      resolve as (value: unknown) => unknown,
      reject as (reason: unknown) => unknown
    );
  return builder;
}

function makeUpdateBuilder(table: unknown) {
  return {
    set: (values: unknown) => ({
      where: (where: unknown) => {
        const record = { table, values, where };
        updateCalls.push(record);
        return {
          returning: () => ({
            then: (resolve: unknown, reject: unknown) =>
              Promise.resolve(updateReturning).then(
                resolve as (value: unknown) => unknown,
                reject as (reason: unknown) => unknown
              ),
          }),
        };
      },
    }),
  };
}

vi.mock('@/db/drizzle', () => ({
  db: {
    select: () => makeSelectBuilder(selectQueues.shift() ?? []),
    insert: (table: unknown) => ({
      values: (values: unknown) => {
        insertCalls.push({ table, values });
        const statement = {
          __insert: true,
          table,
          values,
          then: (resolve: unknown, reject: unknown) =>
            Promise.resolve(
              insertError ? Promise.reject(insertError) : (batchResults[0] ?? [])
            ).then(resolve as (value: unknown) => unknown, reject as (reason: unknown) => unknown),
        };
        return {
          ...statement,
          returning: () => statement,
        };
      },
    }),
    update: (table: unknown) => makeUpdateBuilder(table),
    delete: (table: unknown) => ({
      where: (where: unknown) => {
        deleteCalls.push({ table, where });
        return {};
      },
    }),
    execute: (query: unknown) => {
      executeCalls.push(query);
      return { rows: [] };
    },
    batch: async (statements: unknown[]) => {
      batchCalls.push(statements);
      if (insertError) throw insertError;
      if (batchConflictCount > 0) {
        batchConflictCount -= 1;
        throw Object.assign(new Error('division by zero'), { code: '22012' });
      }
      return batchResults;
    },
  },
}));

import { customerAddresses, customers } from '@/db/schema';
import {
  archiveCustomer,
  createCustomer,
  DuplicateCustomerPhoneError,
  escapeLikePattern,
  findCustomerByPhone,
  normalizeCustomerPhone,
  updateCustomer,
} from '@/modules/customers/customers';
import { sqlWalk } from '@/test/utils/sql-helpers';

const addressDefault = {
  id: 'a1',
  address: 'Calle 1',
  directions: 'Portón verde',
  isDefault: true,
};
const existing = {
  id: 'c1',
  name: 'Ana',
  phoneNumber: '5491111111111',
  pendingDirections: null,
  addressesRevision: 0,
};
const existingRecord = {
  id: 'c1',
  name: 'Ana',
  phoneNumber: '5491111111111',
  addresses: [addressDefault],
};

function queueCustomer(
  row: Record<string, unknown>,
  addresses: Record<string, unknown>[] = [addressDefault]
) {
  selectQueues.push([row]);
  selectQueues.push(addresses.map((address) => ({ customerId: row.id, ...address })));
}

describe('customers service', () => {
  beforeEach(() => {
    selectQueues.length = 0;
    selectCalls.length = 0;
    insertCalls.length = 0;
    updateCalls.length = 0;
    deleteCalls.length = 0;
    executeCalls.length = 0;
    batchCalls = [];
    batchResults = [];
    insertError = null;
    batchConflictCount = 0;
    updateReturning = [];
  });

  it('normalizes phone numbers to digits only and blank to null', () => {
    expect(normalizeCustomerPhone('+54 9 11 1111-1111')).toBe('5491111111111');
    expect(normalizeCustomerPhone('  ')).toBeNull();
    expect(escapeLikePattern('100%_x')).toBe('100\\%\\_x');
  });

  it('finds only live customers by normalized phone with saved addresses', async () => {
    await expect(findCustomerByPhone('   ')).resolves.toBeNull();
    expect(selectCalls).toHaveLength(0);

    queueCustomer(existing);
    await expect(findCustomerByPhone('+54 9 11 1111-1111')).resolves.toEqual(existingRecord);
    const whereSql = sqlWalk(selectCalls[0].where);
    expect(whereSql.text).toContain('deleted_at');
    expect(whereSql.values).toEqual(expect.arrayContaining(['5491111111111']));
  });

  it('rejects a duplicate phone on create with the existing customer attached', async () => {
    queueCustomer(existing);

    await expect(
      createCustomer({ name: 'Ana Dupe', phoneNumber: '+54 9 11 1111-1111' })
    ).rejects.toMatchObject({
      name: 'DuplicateCustomerPhoneError',
      existing: existingRecord,
    });
    expect(batchCalls).toHaveLength(0);
  });

  it('creates a customer with normalized phone and saved addresses atomically', async () => {
    selectQueues.push([]);
    batchResults = [];

    const customer = await createCustomer({
      name: '  Beto  ',
      phoneNumber: '+54 9 11 2222-2222',
      addresses: [
        { address: '  Calle 2  ', directions: '  Timbre 2  ' },
        { address: 'Calle 3', directions: '' },
        { address: 'calle 2', directions: 'duplicate' },
      ],
    });

    expect(customer).toMatchObject({
      id: expect.any(String),
      name: 'beto',
      phoneNumber: '5491122222222',
    });
    expect(customer.addresses).toHaveLength(2);
    expect(customer.addresses[0]).toMatchObject({
      address: 'Calle 2',
      directions: 'Timbre 2',
      isDefault: true,
    });
    expect(customer.addresses[1]).toMatchObject({
      address: 'Calle 3',
      directions: '',
      isDefault: false,
    });
    expect(batchCalls[0]).toHaveLength(2);
    expect(insertCalls[0]).toMatchObject({ table: customers });
    expect(insertCalls[0].values).toMatchObject({
      name: 'beto',
      phoneNumber: '5491122222222',
      pendingDirections: null,
    });
    expect(insertCalls[0].values).toMatchObject({ id: customer.id });
    expect(insertCalls[1]).toMatchObject({ table: customerAddresses });
    expect(insertCalls[1].values).toEqual([
      expect.objectContaining({
        customerId: customer.id,
        address: 'Calle 2',
        directions: 'Timbre 2',
        isDefault: true,
      }),
      expect.objectContaining({
        customerId: customer.id,
        address: 'Calle 3',
        directions: '',
        isDefault: false,
      }),
    ]);
  });

  it('stores created customer names lowercase', async () => {
    selectQueues.push([]);
    batchResults = [[{ id: 'c-norm', name: 'mark ruddigger', phoneNumber: null }]];

    const customer = await createCustomer({ name: '  Mark Ruddigger  ' });

    expect(customer.name).toBe('mark ruddigger');
    expect(insertCalls[0].values).toMatchObject({ name: 'mark ruddigger' });
  });

  it('stores edited customer names lowercase', async () => {
    queueCustomer(existing);
    selectQueues.push([]);
    updateReturning = [{ ...existing, name: "ana o'connor" }];

    const updated = await updateCustomer('c1', { name: "  Ana O'Connor " });

    expect(updated?.name).toBe("ana o'connor");
    expect(updateCalls[0].values).toMatchObject({ name: "ana o'connor" });
  });

  it('preserves pending directions for a new customer without addresses', async () => {
    selectQueues.push([]);
    batchResults = [[{ id: 'c2', name: 'Beto', phoneNumber: null }]];

    const customer = await createCustomer({
      name: 'Beto',
      pendingDirections: '  Tocar timbre 2  ',
      addresses: [],
    });

    expect(customer.addresses).toEqual([]);
    expect(insertCalls[0].values).toMatchObject({ pendingDirections: 'Tocar timbre 2' });
    expect(batchCalls[0]).toHaveLength(1);
  });

  it('recovers a concurrent insert race on the customer phone index', async () => {
    selectQueues.push([]);
    queueCustomer(existing);
    insertError = Object.assign(new Error('duplicate key'), { code: '23505' });

    await expect(
      createCustomer({ name: 'Ana', phoneNumber: '5491111111111' })
    ).rejects.toBeInstanceOf(DuplicateCustomerPhoneError);
  });

  it('rejects a duplicate phone on edit with the conflicting live customer', async () => {
    const other = {
      id: 'c-other',
      name: 'Otra',
      phoneNumber: '5491111111111',
      addresses: [],
    };
    queueCustomer(existing);
    queueCustomer({ ...existing, id: 'c-other', name: 'Otra' }, []);
    batchResults = [[existingRecord], [other]];

    await expect(updateCustomer('c1', { phoneNumber: '+54 9 11 1111-1111' })).rejects.toMatchObject(
      { name: 'DuplicateCustomerPhoneError', existing: other }
    );
    expect(updateCalls).toHaveLength(0);
    const duplicateLookupWhere = sqlWalk(selectCalls[2].where);
    expect(duplicateLookupWhere.text).toContain('deleted_at');
    expect(duplicateLookupWhere.values).toEqual(expect.arrayContaining(['c1', '5491111111111']));
  });

  it('allows keeping the same phone on edit without flagging self', async () => {
    queueCustomer(existing);
    selectQueues.push([]);
    updateReturning = [existing];

    await expect(updateCustomer('c1', { phoneNumber: '5491111111111' })).resolves.toEqual(
      existingRecord
    );
    expect(updateCalls[0].values).toMatchObject({ phoneNumber: '5491111111111' });
    expect(updateCalls[0].table).toBe(customers);
  });

  it('returns null when editing a missing or deleted customer', async () => {
    selectQueues.push([]);
    await expect(updateCustomer('missing', { name: 'Ana' })).resolves.toBeNull();
    expect(updateCalls).toHaveLength(0);
  });

  it('reconciles saved addresses, promotes a remaining usual address, and consumes pending directions', async () => {
    const addressTwo = {
      id: 'a2',
      address: 'Calle 2',
      directions: '',
      isDefault: false,
    };
    queueCustomer(existing, [addressDefault, addressTwo]);
    batchResults = [[], [existing]];

    const updated = await updateCustomer('c1', {
      addresses: [
        { id: 'a1', address: 'Calle 1', directions: 'Portón verde', isDefault: false },
        { id: 'a2', address: 'Calle 2', directions: 'Depto 2B', isDefault: true },
        { address: 'Calle 3', directions: '' },
      ],
    });

    expect(updated?.addresses).toEqual([
      { id: 'a1', address: 'Calle 1', directions: 'Portón verde', isDefault: false },
      { id: 'a2', address: 'Calle 2', directions: 'Depto 2B', isDefault: true },
      expect.objectContaining({ address: 'Calle 3', directions: '', isDefault: false }),
    ]);
    expect(executeCalls[0]).toBeTruthy();
    const executeSql = executeCalls.map((query) => sqlWalk(query));
    const insertSql = executeSql.find((query) => query.text.includes('INSERT INTO'));
    expect(insertSql?.text).toContain('addresses_revision');
    expect(insertSql?.values).toEqual(
      expect.arrayContaining(['c1', 'Calle 3', 'calle 3', false, 1])
    );
    expect(updateCalls.some((call) => call.table === customerAddresses)).toBe(true);
    // One update for the edited existing address, one clear of the old usual,
    // one set of the new usual.
    const addressUpdates = updateCalls.filter((call) => call.table === customerAddresses);
    expect(addressUpdates.length).toBe(3);
    expect(addressUpdates[0].values).toMatchObject({ directions: 'Depto 2B' });
    expect(addressUpdates[0].values).toMatchObject({ normalizedAddress: 'calle 2' });
    expect(addressUpdates[1].values).toMatchObject({ isDefault: false });
    expect(addressUpdates[2].values).toMatchObject({ isDefault: true });
  });

  it('deletes omitted addresses and promotes deterministically when the usual one is removed', async () => {
    const addressTwo = {
      id: 'a2',
      address: 'Calle 2',
      directions: '',
      isDefault: false,
    };
    queueCustomer(existing, [addressDefault, addressTwo]);
    batchResults = [[], [existing]];

    const updated = await updateCustomer('c1', {
      addresses: [{ id: 'a2', address: 'Calle 2', directions: '', isDefault: false }],
    });

    expect(updated?.addresses).toEqual([{ ...addressTwo, isDefault: true }]);
    expect(deleteCalls).toHaveLength(1);
    expect(deleteCalls[0].table).toBe(customerAddresses);
    const whereSql = sqlWalk(deleteCalls[0].where);
    expect(whereSql.values).toEqual(expect.arrayContaining(['c1', 'a1']));
    const setUsual = updateCalls.find(
      (call) =>
        call.table === customerAddresses &&
        (call.values as { isDefault?: boolean }).isDefault === true
    );
    expect(setUsual).toBeTruthy();
  });

  it('reuses an exact normalized duplicate saved address without writing', async () => {
    queueCustomer(existing, [addressDefault]);

    const updated = await updateCustomer('c1', {
      addresses: [{ address: 'calle 1', directions: 'Different gate' }],
    });

    expect(updated).toEqual(existingRecord);
    expect(batchCalls).toHaveLength(0);
    expect(insertCalls).toHaveLength(0);
    expect(updateCalls).toHaveLength(0);
  });

  it('consumes pending directions when saving the first address', async () => {
    queueCustomer({ ...existing, pendingDirections: 'Tocar timbre 3' }, []);
    batchResults = [[], [existing]];

    const updated = await updateCustomer('c1', {
      addresses: [{ address: 'Calle 1', directions: '' }],
    });

    expect(updated?.addresses).toEqual([
      expect.objectContaining({
        address: 'Calle 1',
        directions: 'Tocar timbre 3',
        isDefault: true,
      }),
    ]);
    const revisionGuard = sqlWalk(executeCalls[0]);
    expect(revisionGuard.text).toContain('pending_directions = NULL');
    expect(revisionGuard.text).toContain('addresses_revision');
    expect(revisionGuard.values).toEqual(expect.arrayContaining(['c1', 0]));
  });

  it('replans saved addresses from fresh state after a concurrent revision conflict', async () => {
    const concurrent = {
      id: 'a-concurrent',
      address: 'Calle 9',
      directions: '',
      isDefault: false,
    };
    queueCustomer(existing, [addressDefault]);
    queueCustomer({ ...existing, addressesRevision: 1 }, [addressDefault, concurrent]);
    batchConflictCount = 1;

    const updated = await updateCustomer('c1', {
      addresses: [
        { id: 'a1', address: 'Calle 1', directions: 'Portón verde', isDefault: false },
        { address: 'Calle 2', directions: 'Timbre 2', isDefault: true },
      ],
    });

    expect(batchCalls).toHaveLength(2);
    expect(updated?.addresses).toEqual([
      { id: 'a1', address: 'Calle 1', directions: 'Portón verde', isDefault: false },
      expect.objectContaining({ address: 'Calle 2', directions: 'Timbre 2', isDefault: true }),
    ]);
    expect(deleteCalls).toHaveLength(1);
    expect(deleteCalls[0].table).toBe(customerAddresses);
    expect(sqlWalk(deleteCalls[0].where).values).toEqual(
      expect.arrayContaining(['c1', 'a-concurrent'])
    );
    const allQueries = executeCalls.map((query) => sqlWalk(query));
    const retryGuard = allQueries
      .filter(
        (query) => !query.text.includes('INSERT INTO') && query.text.includes('addresses_revision')
      )
      .at(-1);
    expect(retryGuard?.values).toEqual(expect.arrayContaining(['c1', 1]));
    const retryInsert = allQueries.filter((query) => query.text.includes('INSERT INTO')).at(-1);
    expect(retryInsert).toBeTruthy();
    // New rows stay non-default until the old usual address is demoted.
    expect(retryInsert?.values).toEqual(
      expect.arrayContaining(['c1', 'Calle 2', 'calle 2', 'Timbre 2', false, 2])
    );
    expect(retryInsert?.values).not.toContain(true);
    const addressUpdates = updateCalls.filter((call) => call.table === customerAddresses);
    expect(addressUpdates.at(-2)?.values).toMatchObject({ isDefault: false });
    expect(addressUpdates.at(-1)?.values).toMatchObject({ isDefault: true });
  });

  it('does not insert orphan addresses when the customer is archived before the retry', async () => {
    queueCustomer(existing, [addressDefault]);
    selectQueues.push([]);
    batchConflictCount = 1;

    await expect(
      updateCustomer('c1', {
        addresses: [{ address: 'Calle 2', directions: 'Timbre 2', isDefault: false }],
      })
    ).resolves.toBeNull();

    expect(batchCalls).toHaveLength(1);
    const [revisionGuard, insertGuard] = executeCalls.map((query) => sqlWalk(query));
    expect(revisionGuard.text).toMatch(/deleted_at/is);
    expect(revisionGuard.text).toContain('addresses_revision');
    expect(insertGuard.text).toContain('INSERT INTO');
    expect(insertGuard.text).toMatch(/deleted_at/is);
    expect(insertGuard.text).toContain('addresses_revision');
    expect(insertGuard.values).toEqual(
      expect.arrayContaining(['c1', 'Calle 2', 'calle 2', 'Timbre 2', false, 1])
    );
  });

  it('soft-deletes a live customer by id', async () => {
    updateReturning = [{ id: 'c1' }];
    const updated = await archiveCustomer('c1');
    expect(updated).toBe(true);
    expect(updateCalls[0].table).toBe(customers);
    expect(updateCalls[0].values).toMatchObject({
      deletedAt: expect.any(Date),
      updatedAt: expect.any(Date),
    });
    const whereSql = sqlWalk(updateCalls[0].where);
    expect(whereSql.text).toContain('deleted_at');
    expect(whereSql.values).toContain('c1');
  });

  it('returns false when archiving a missing or already deleted customer', async () => {
    updateReturning = [];

    await expect(archiveCustomer('missing')).resolves.toBe(false);
  });
});
