import { beforeEach, describe, expect, it, vi } from 'vitest';

const selectQueues: unknown[][] = [];
const selectWheres: unknown[] = [];
let insertValues: unknown = null;
let insertError: unknown = null;
let insertReturning: unknown[] = [];
let updateTable: unknown = null;
let updateValues: unknown = null;
let updateWhere: unknown = null;
let updateReturning: unknown[] = [];

vi.mock('@/db/drizzle', () => ({
  db: {
    select: () => {
      const rows = selectQueues.shift() ?? [];
      const builder: Record<string, unknown> = {};
      builder.from = () => builder;
      builder.where = (where: unknown) => {
        selectWheres.push(where);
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
    },
    insert: () => ({
      values: (values: unknown) => {
        insertValues = values;
        return {
          returning: async () => {
            if (insertError) throw insertError;
            return insertReturning;
          },
        };
      },
    }),
    update: (table: unknown) => ({
      set: (values: unknown) => {
        updateTable = table;
        updateValues = values;
        return {
          where: (where: unknown) => {
            updateWhere = where;
            return {
              returning: async () => updateReturning,
            };
          },
        };
      },
    }),
  },
}));

import { customers } from '@/db/schema';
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

const existing = {
  id: 'c1',
  name: 'Ana',
  phoneNumber: '5491111111111',
  address: 'Calle 1',
  notes: 'Portón verde',
};

describe('customers service', () => {
  beforeEach(() => {
    selectQueues.length = 0;
    selectWheres.length = 0;
    insertValues = null;
    insertError = null;
    insertReturning = [];
    updateTable = null;
    updateValues = null;
    updateWhere = null;
    updateReturning = [];
  });

  it('normalizes phone numbers to digits only and blank to null', () => {
    expect(normalizeCustomerPhone('+54 9 11 1111-1111')).toBe('5491111111111');
    expect(normalizeCustomerPhone('  ')).toBeNull();
    expect(escapeLikePattern('100%_x')).toBe('100\\%\\_x');
  });

  it('finds only live customers by normalized phone and skips blank lookups', async () => {
    await expect(findCustomerByPhone('   ')).resolves.toBeNull();
    expect(selectWheres).toHaveLength(0);

    selectQueues.push([existing]);
    await expect(findCustomerByPhone('+54 9 11 1111-1111')).resolves.toEqual(existing);
    const whereSql = sqlWalk(selectWheres[0]);
    expect(whereSql.text).toContain('deleted_at');
    expect(whereSql.values).toEqual(expect.arrayContaining(['5491111111111']));
  });

  it('rejects a duplicate phone on create with the existing customer attached', async () => {
    selectQueues.push([existing]);

    await expect(
      createCustomer({ name: 'Ana Dupe', phoneNumber: '+54 9 11 1111-1111' })
    ).rejects.toMatchObject({
      name: 'DuplicateCustomerPhoneError',
      existing,
    });
    expect(insertValues).toBeNull();
  });

  it('creates a customer with normalized phone and trimmed optional text', async () => {
    selectQueues.push([]);
    insertReturning = [{ ...existing, id: 'c2', name: 'Beto' }];

    const customer = await createCustomer({
      name: '  Beto  ',
      phoneNumber: '+54 9 11 2222-2222',
      address: '  Calle 2  ',
      notes: '   ',
    });

    expect(customer.id).toBe('c2');
    expect(insertValues).toMatchObject({
      name: 'Beto',
      phoneNumber: '5491122222222',
      address: 'Calle 2',
      notes: null,
    });
  });

  it('recovers a concurrent insert race on the customer phone index', async () => {
    selectQueues.push([], [existing]);
    insertError = Object.assign(new Error('duplicate key'), { code: '23505' });

    await expect(
      createCustomer({ name: 'Ana', phoneNumber: '5491111111111' })
    ).rejects.toBeInstanceOf(DuplicateCustomerPhoneError);
  });

  it('rejects a duplicate phone on edit with the conflicting live customer', async () => {
    const other = { ...existing, id: 'c-other', name: 'Otra' };
    selectQueues.push([existing], [other]);

    await expect(updateCustomer('c1', { phoneNumber: '+54 9 11 1111-1111' })).rejects.toMatchObject(
      { name: 'DuplicateCustomerPhoneError', existing: other }
    );
    expect(updateValues).toBeNull();
    const duplicateLookupWhere = sqlWalk(selectWheres[1]);
    expect(duplicateLookupWhere.text).toContain('deleted_at');
    expect(duplicateLookupWhere.values).toEqual(expect.arrayContaining(['c1', '5491111111111']));
  });

  it('allows keeping the same phone on edit without flagging self', async () => {
    selectQueues.push([existing], []);
    updateReturning = [existing];

    await expect(updateCustomer('c1', { phoneNumber: '5491111111111' })).resolves.toEqual(existing);
    expect(updateValues).toMatchObject({ phoneNumber: '5491111111111' });
  });

  it('returns null when editing a missing or deleted customer', async () => {
    selectQueues.push([]);
    await expect(updateCustomer('missing', { name: 'Ana' })).resolves.toBeNull();
    expect(updateValues).toBeNull();
  });

  it('clears optional fields sent as blanks', async () => {
    selectQueues.push([existing]);
    updateReturning = [{ ...existing, phoneNumber: null, address: null, notes: null }];

    await updateCustomer('c1', { phoneNumber: '', address: '', notes: '' });

    expect(updateValues).toMatchObject({
      phoneNumber: null,
      address: null,
      notes: null,
    });
  });

  it('soft-deletes a live customer by id', async () => {
    updateReturning = [{ id: 'c1' }];

    await expect(archiveCustomer('c1')).resolves.toBe(true);

    expect(updateTable).toBe(customers);
    expect(updateValues).toMatchObject({
      deletedAt: expect.any(Date),
      updatedAt: expect.any(Date),
    });
    const whereSql = sqlWalk(updateWhere);
    expect(whereSql.text).toContain('deleted_at');
    expect(whereSql.values).toContain('c1');
  });

  it('returns false when archiving a missing or already deleted customer', async () => {
    updateReturning = [];

    await expect(archiveCustomer('missing')).resolves.toBe(false);
  });
});
