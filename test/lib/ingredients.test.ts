// Mock dependencies before imports
vi.mock('@/db/drizzle', () => ({
  db: {
    select: vi.fn(),
    execute: vi.fn(),
    batch: vi.fn(),
  },
}));

import { beforeEach, describe, expect, it, vi } from 'vitest';

import { db } from '@/db/drizzle';
import {
  createIngredient,
  createIngredientSchema,
  deleteIngredient,
  getInventoryItems,
  getInventoryStats,
  getLowStockAlerts,
  listIngredients,
  updateIngredient,
  updateIngredientSchema,
} from '@/modules/products/ingredients';
import { sqlWalk } from '@/test/utils/sql-helpers';

const mockDb = vi.mocked(db);

type QueryResult = unknown[] | Promise<unknown[]>;

function thenableBuilder(result: QueryResult) {
  const builder: Record<string, unknown> = {};
  const resolveResult = () => (result instanceof Promise ? result : Promise.resolve(result));
  builder.from = vi.fn(() => builder);
  builder.innerJoin = vi.fn(() => builder);
  builder.where = vi.fn(() => builder);
  builder.orderBy = vi.fn(() => builder);
  builder.limit = vi.fn(() => builder);
  builder.then = (resolve: (rows: unknown[]) => unknown, reject: (reason: unknown) => unknown) =>
    resolveResult().then(resolve, reject);
  return builder;
}

function mockSelectRows(rows: QueryResult) {
  mockDb.select.mockReturnValue(thenableBuilder(rows) as never);
}

function mockCreatePrecheck(rows: unknown[]) {
  const where = vi.fn().mockReturnValue({ limit: vi.fn().mockResolvedValue(rows) });
  mockDb.select.mockReturnValue({
    from: vi.fn().mockReturnValue({ where }),
  } as never);
  return where;
}

function mockDeleteBatch(row: { deleted_id: number | null; ingredient_exists: boolean }) {
  mockDb.execute.mockImplementation(((query: unknown) => ({ query })) as never);
  mockDb.batch.mockResolvedValue([{ rows: [] }, { rows: [row] }] as never);
}

describe('ingredient catalog schemas', () => {
  it('trims names and units, validates money bounds, and defaults the threshold', () => {
    const parsed = createIngredientSchema.safeParse({
      name: '  Tomato  ',
      unit: ' kg ',
      price: ' 2.50 ',
    });

    expect(parsed.success).toBe(true);
    expect(parsed.data).toEqual({
      name: 'Tomato',
      unit: 'kg',
      price: '2.50',
      minThreshold: 10,
    });

    for (const price of ['-1', '10abc', '1e3', 'Infinity', '999999999.99', '1.234']) {
      expect(createIngredientSchema.safeParse({ name: 'Tomato', unit: 'kg', price }).success).toBe(
        false
      );
    }
    expect(
      createIngredientSchema.safeParse({ name: '   ', unit: 'kg', price: '2.50' }).success
    ).toBe(false);
    expect(
      createIngredientSchema.safeParse({
        name: 'a'.repeat(121),
        unit: 'kg',
        price: '2.50',
      }).success
    ).toBe(false);
    expect(
      createIngredientSchema.safeParse({
        name: 'Tomato',
        unit: 'kg',
        price: '2.50',
        minThreshold: -1,
      }).success
    ).toBe(false);
    expect(
      createIngredientSchema.safeParse({
        name: 'Tomato',
        unit: 'kg',
        price: '2.50',
        minThreshold: 2147483648,
      }).success
    ).toBe(false);
  });

  it('keeps update thresholds optional and still requires the editable fields', () => {
    expect(
      updateIngredientSchema.safeParse({ name: 'Flour', unit: 'kg', price: '2.50' }).success
    ).toBe(true);
    expect(
      updateIngredientSchema.safeParse({
        name: 'Flour',
        unit: 'kg',
        price: '2.50',
        minThreshold: 8,
      }).success
    ).toBe(true);
    expect(updateIngredientSchema.safeParse({ unit: 'kg', price: '2.50' }).success).toBe(false);
  });
});

describe('ingredient reads', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('lists ingredient options ordered by name', async () => {
    const rows = [
      { id: 1, name: 'Beef', unit: 'g' },
      { id: 2, name: 'Bun', unit: 'unit' },
    ];
    mockSelectRows(rows);

    await expect(listIngredients()).resolves.toEqual(rows);
  });

  it('propagates ingredient list failures instead of returning an empty list', async () => {
    mockSelectRows(Promise.reject(new Error('ingredients unavailable')));

    await expect(listIngredients()).rejects.toThrow('ingredients unavailable');
  });

  it('returns inventory rows and propagates inventory read failures', async () => {
    const rows = [
      {
        id: 'inv-1',
        ingredientId: 1,
        ingredientName: 'Tomato',
        quantity: 5,
        minThreshold: 2,
        unit: 'kg',
        price: '2.00',
        lastUpdated: new Date('2026-01-01T00:00:00Z'),
      },
    ];
    mockSelectRows(rows);
    await expect(getInventoryItems()).resolves.toEqual(rows);

    mockSelectRows(Promise.reject(new Error('inventory unavailable')));
    await expect(getInventoryItems()).rejects.toThrow('inventory unavailable');
  });

  it('propagates low-stock alert read failures', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    mockSelectRows(Promise.reject(new Error('alerts unavailable')));

    await expect(getLowStockAlerts()).rejects.toThrow('alerts unavailable');
    expect(errorSpy).toHaveBeenCalledWith(
      '[inventory] Low stock alerts query failed',
      expect.objectContaining({ errorName: 'Error' })
    );
    errorSpy.mockRestore();
  });

  it('computes stock value in integer cents without float drift', async () => {
    mockSelectRows([
      { quantity: 3, minThreshold: 5, price: '0.10' },
      { quantity: 2, minThreshold: 0, price: '0.20' },
      { quantity: 0, minThreshold: 5, price: '0.10' },
    ]);

    await expect(getInventoryStats()).resolves.toEqual({
      totalItems: 3,
      lowStockItems: 1,
      outOfStockItems: 1,
      totalValue: 0.7,
    });
  });
});

describe('createIngredient', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('returns a validation failure without touching the database for invalid input', async () => {
    const result = await createIngredient({ name: 'Tomato', unit: 'kg', price: '10abc' });

    expect(result).toEqual({
      ok: false,
      error: { code: 'validation', message: 'Price must be a valid non-negative number' },
    });
    expect(mockDb.select).not.toHaveBeenCalled();
    expect(mockDb.execute).not.toHaveBeenCalled();
  });

  it('rejects case-insensitive duplicate names before inserting', async () => {
    const where = mockCreatePrecheck([{ id: 7 }]);

    const result = await createIngredient({ name: '  Tomato ', unit: 'kg', price: '2.50' });

    expect(result).toEqual({ ok: false, error: { code: 'duplicate' } });
    const condition = sqlWalk(where.mock.calls[0][0]);
    expect(condition.text).toContain('lower');
    expect(condition.values).toContain('tomato');
    expect(mockDb.execute).not.toHaveBeenCalled();
  });

  it('creates the ingredient with its zero-stock inventory row in one atomic statement', async () => {
    mockCreatePrecheck([]);
    mockDb.execute.mockResolvedValue({ rows: [{ id: 9, name: 'Tomato' }] } as never);

    const result = await createIngredient({ name: 'Tomato', unit: 'kg', price: '2.50' });

    expect(result).toEqual({ ok: true, ingredient: { id: 9, name: 'Tomato' } });
    expect(mockDb.execute).toHaveBeenCalledTimes(1);
    const sql = sqlWalk(mockDb.execute.mock.calls[0][0]);
    expect(sql.text).toContain('INSERT INTO');
    expect(sql.text).toContain('ingredients');
    expect(sql.text).toContain('inventory');
    expect(sql.text).toContain('min_threshold');
    expect(sql.values).toEqual(expect.arrayContaining(['Tomato', 'kg', '2.50', 10]));
  });

  it('maps a unique-name race to a duplicate failure', async () => {
    mockCreatePrecheck([]);
    mockDb.execute.mockRejectedValue(Object.assign(new Error('dup'), { code: '23505' }));

    await expect(createIngredient({ name: 'Tomato', unit: 'kg', price: '2.50' })).resolves.toEqual({
      ok: false,
      error: { code: 'duplicate' },
    });
  });

  it('propagates unexpected database failures', async () => {
    mockCreatePrecheck([]);
    mockDb.execute.mockRejectedValue(new Error('db down'));

    await expect(createIngredient({ name: 'Tomato', unit: 'kg', price: '2.50' })).rejects.toThrow(
      'db down'
    );
  });
});

describe('updateIngredient', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('uses the shared generic validation message for invalid input', async () => {
    const result = await updateIngredient(1, {
      name: 'Flour',
      unit: 'kg',
      price: '999999999.99',
    });

    expect(result).toEqual({
      ok: false,
      error: { code: 'validation', message: 'Invalid ingredient input' },
    });
    expect(mockDb.execute).not.toHaveBeenCalled();
  });

  it('updates ingredient and inventory atomically with an optional threshold', async () => {
    mockDb.execute.mockResolvedValue({ rows: [{ id: 1, inventory_updated: true }] } as never);

    const result = await updateIngredient(1, {
      name: 'Flour',
      unit: 'kg',
      price: '2.50',
      minThreshold: 8,
    });

    expect(result).toEqual({ ok: true });
    expect(mockDb.execute).toHaveBeenCalledTimes(1);
    const sql = sqlWalk(mockDb.execute.mock.calls[0][0]);
    expect(sql.text).toContain('updated_ingredient');
    expect(sql.text).toContain('updated_inventory');
    expect(sql.text).toContain('min_threshold');
    expect(sql.values).toEqual(expect.arrayContaining(['Flour', 'kg', '2.50', 8, 1]));
  });

  it('omits the threshold assignment when it is not provided', async () => {
    mockDb.execute.mockResolvedValue({ rows: [{ id: 1, inventory_updated: true }] } as never);

    const result = await updateIngredient(1, { name: 'Flour', unit: 'kg', price: '2.50' });

    expect(result).toEqual({ ok: true });
    const sql = sqlWalk(mockDb.execute.mock.calls[0][0]);
    expect(sql.text).not.toContain('min_threshold');
    expect(sql.values).toEqual(['Flour', 'kg', '2.50', 1, 'kg']);
  });

  it('returns not_found when the ingredient does not exist', async () => {
    mockDb.execute.mockResolvedValue({
      rows: [{ id: null, inventory_updated: false }],
    } as never);

    await expect(
      updateIngredient(1, { name: 'Flour', unit: 'kg', price: '2.50' })
    ).resolves.toEqual({ ok: false, error: { code: 'not_found' } });
  });

  it('maps a unique-name race to a duplicate failure', async () => {
    mockDb.execute.mockRejectedValue(Object.assign(new Error('dup'), { code: '23505' }));

    await expect(
      updateIngredient(1, { name: 'Flour', unit: 'kg', price: '2.50' })
    ).resolves.toEqual({ ok: false, error: { code: 'duplicate' } });
  });
});

describe('deleteIngredient', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('locks the ingredient and guards deletion against product links in one batch', async () => {
    mockDeleteBatch({ deleted_id: 1, ingredient_exists: true });

    const result = await deleteIngredient(1);

    expect(result).toEqual({ ok: true });
    expect(mockDb.execute).toHaveBeenCalledTimes(2);
    expect(mockDb.batch).toHaveBeenCalledTimes(1);
    const lockSql = sqlWalk(mockDb.execute.mock.calls[0][0]);
    expect(lockSql.text).toContain('FOR UPDATE');
    const deleteSql = sqlWalk(mockDb.execute.mock.calls[1][0]);
    expect(deleteSql.text).toContain('NOT EXISTS');
    expect(deleteSql.text).toContain('deleted');
  });

  it('rejects deleting an ingredient linked to a product', async () => {
    mockDeleteBatch({ deleted_id: null, ingredient_exists: true });

    await expect(deleteIngredient(1)).resolves.toEqual({
      ok: false,
      error: { code: 'in_use' },
    });
  });

  it('returns not_found when deleting a missing ingredient', async () => {
    mockDeleteBatch({ deleted_id: null, ingredient_exists: false });

    await expect(deleteIngredient(1)).resolves.toEqual({
      ok: false,
      error: { code: 'not_found' },
    });
  });
});
