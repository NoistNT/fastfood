// Mock dependencies before imports
vi.mock('@/db/drizzle');

import { describe, expect, it, vi, beforeEach } from 'vitest';
import { PgDialect } from 'drizzle-orm/pg-core';

import { db } from '@/db/drizzle';
import {
  archiveProduct,
  createProduct,
  createProductSchema,
  getProductById,
  listIngredientOptions,
  listProducts,
  updateProduct,
  updateProductSchema,
} from '@/modules/products/catalog';
import { sqlWalk } from '@/test/utils/sql-helpers';

const mockDb = vi.mocked(db);

function mockListProductsRows(rows: unknown[]) {
  mockDb.select.mockReturnValue({
    from: vi.fn().mockReturnValue({
      leftJoin: vi.fn().mockReturnValue({
        leftJoin: vi.fn().mockReturnValue({ orderBy: vi.fn().mockResolvedValue(rows) }),
      }),
    }),
  } as any);
}

function mockIngredientSelect(rows: { id: number }[]) {
  mockDb.select.mockReturnValue({
    from: vi.fn().mockReturnValue({ where: vi.fn().mockResolvedValue(rows) }),
  } as any);
}

function row(overrides: Record<string, unknown> = {}) {
  return {
    id: 1,
    name: 'Burger',
    description: 'Beef patty',
    price: '10.00',
    available: true,
    createdAt: new Date('2026-01-01T00:00:00Z'),
    updatedAt: new Date('2026-01-02T00:00:00Z'),
    ingredients: 'Bun',
    ingredientId: 1,
    ...overrides,
  };
}

describe('product catalog schemas', () => {
  it('rejects whitespace-only and over-length product names on create and update', () => {
    expect(createProductSchema.safeParse({ name: '   ', price: '10.00' }).success).toBe(false);
    expect(updateProductSchema.safeParse({ name: '   ' }).success).toBe(false);
    expect(createProductSchema.safeParse({ name: 'a'.repeat(121), price: '10.00' }).success).toBe(
      false
    );
    expect(updateProductSchema.safeParse({ name: 'a'.repeat(121) }).success).toBe(false);
    expect(createProductSchema.safeParse({ name: '  Burger  ', price: '10.00' }).data?.name).toBe(
      'Burger'
    );
  });

  it('bounds prices to numeric(10,2) and positive values', () => {
    expect(createProductSchema.safeParse({ name: 'Burger', price: '10.99' }).success).toBe(true);
    expect(createProductSchema.safeParse({ name: 'Burger', price: '99999999.99' }).success).toBe(
      true
    );

    for (const price of ['0', '0.00', '-1', '12abc', '1e3', 'Infinity', '100000000.00', '1.234']) {
      expect(createProductSchema.safeParse({ name: 'Burger', price }).success).toBe(false);
    }
  });

  it('allows partial updates with valid optional fields', () => {
    expect(updateProductSchema.safeParse({ available: false }).success).toBe(true);
    expect(updateProductSchema.safeParse({ price: '15.50' }).success).toBe(true);
    expect(updateProductSchema.safeParse({ price: '15.500' }).success).toBe(false);
  });

  it('bounds ingredient ids to positive int4 values', () => {
    expect(createProductSchema.safeParse({ name: 'Burger', price: '1.00' }).success).toBe(true);
    expect(
      createProductSchema.safeParse({ name: 'Burger', price: '1.00', ingredientIds: [1, 2] })
        .success
    ).toBe(true);
    expect(
      createProductSchema.safeParse({
        name: 'Burger',
        price: '1.00',
        ingredientIds: [0],
      }).success
    ).toBe(false);
    expect(
      createProductSchema.safeParse({
        name: 'Burger',
        price: '1.00',
        ingredientIds: [2147483648],
      }).success
    ).toBe(false);
  });
});

describe('product catalog reads', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('groups ingredient links and keeps the shared product projection', async () => {
    const createdAt = new Date('2026-01-01T00:00:00Z');
    const updatedAt = new Date('2026-01-02T00:00:00Z');
    mockListProductsRows([
      row({ id: 1, ingredients: 'Bun', ingredientId: 1, createdAt, updatedAt }),
      row({ id: 1, ingredients: 'Beef', ingredientId: 2, createdAt, updatedAt }),
      row({ id: 2, name: 'Fries', ingredients: null, ingredientId: null }),
    ]);

    const products = await listProducts();

    expect(products).toEqual([
      {
        id: 1,
        name: 'Burger',
        description: 'Beef patty',
        price: '10.00',
        available: true,
        createdAt,
        updatedAt,
        ingredients: ['Bun', 'Beef'],
        ingredientIds: [1, 2],
      },
      {
        id: 2,
        name: 'Fries',
        description: 'Beef patty',
        price: '10.00',
        available: true,
        createdAt: new Date('2026-01-01T00:00:00Z'),
        updatedAt: new Date('2026-01-02T00:00:00Z'),
        ingredients: [],
        ingredientIds: [],
      },
    ]);
  });

  it('propagates catalog read failures instead of returning an empty list', async () => {
    mockDb.select.mockReturnValue({
      from: vi.fn().mockReturnValue({
        leftJoin: vi.fn().mockReturnValue({
          leftJoin: vi.fn().mockReturnValue({
            orderBy: vi.fn().mockRejectedValue(new Error('catalog unavailable')),
          }),
        }),
      }),
    } as any);

    await expect(listProducts()).rejects.toThrow('catalog unavailable');
  });

  it('lists ingredient options ordered by name', async () => {
    const options = [
      { id: 1, name: 'Beef', unit: 'g' },
      { id: 2, name: 'Bun', unit: 'unit' },
    ];
    mockDb.select.mockReturnValue({
      from: vi.fn().mockReturnValue({ orderBy: vi.fn().mockResolvedValue(options) }),
    } as any);

    await expect(listIngredientOptions()).resolves.toEqual(options);
  });

  it('propagates ingredient option read failures instead of returning an empty list', async () => {
    mockDb.select.mockReturnValue({
      from: vi.fn().mockReturnValue({
        orderBy: vi.fn().mockRejectedValue(new Error('ingredients unavailable')),
      }),
    } as any);

    await expect(listIngredientOptions()).rejects.toThrow('ingredients unavailable');
  });

  it('returns a single product with its linked ingredients', async () => {
    mockDb.select
      .mockReturnValueOnce({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            limit: vi.fn().mockResolvedValue([
              {
                id: 1,
                name: 'Burger',
                description: 'Beef patty',
                price: '10.00',
                available: true,
              },
            ]),
          }),
        }),
      } as any)
      .mockReturnValueOnce({
        from: vi.fn().mockReturnValue({
          innerJoin: vi.fn().mockReturnValue({
            where: vi.fn().mockResolvedValue([
              { id: 1, name: 'Bun' },
              { id: 2, name: 'Beef' },
            ]),
          }),
        }),
      } as any);

    await expect(getProductById(1)).resolves.toEqual({
      id: 1,
      name: 'Burger',
      description: 'Beef patty',
      price: '10.00',
      available: true,
      ingredients: [
        { id: 1, name: 'Bun' },
        { id: 2, name: 'Beef' },
      ],
    });
  });

  it('returns null for a missing product without querying its ingredients', async () => {
    mockDb.select.mockReturnValue({
      from: vi.fn().mockReturnValue({
        where: vi.fn().mockReturnValue({ limit: vi.fn().mockResolvedValue([]) }),
      }),
    } as any);

    await expect(getProductById(999)).resolves.toBeNull();
    expect(mockDb.select).toHaveBeenCalledTimes(1);
  });

  it('propagates single-product read failures', async () => {
    mockDb.select.mockReturnValue({
      from: vi.fn().mockReturnValue({
        where: vi.fn().mockReturnValue({
          limit: vi.fn().mockRejectedValue(new Error('product unavailable')),
        }),
      }),
    } as any);

    await expect(getProductById(1)).rejects.toThrow('product unavailable');
  });

  it('propagates ingredient read failures after loading a product', async () => {
    mockDb.select
      .mockReturnValueOnce({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            limit: vi.fn().mockResolvedValue([{ ...row(), ingredients: undefined }]),
          }),
        }),
      } as any)
      .mockReturnValueOnce({
        from: vi.fn().mockReturnValue({
          innerJoin: vi.fn().mockReturnValue({
            where: vi.fn().mockRejectedValue(new Error('links unavailable')),
          }),
        }),
      } as any);

    await expect(getProductById(1)).rejects.toThrow('links unavailable');
  });
});

describe('createProduct', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('returns a validation failure for invalid input before touching the database', async () => {
    const result = await createProduct({ description: 'missing name and price' });

    expect(result).toEqual({
      ok: false,
      error: { code: 'validation', message: 'Invalid input: expected string, received undefined' },
    });
    expect(mockDb.select).not.toHaveBeenCalled();
    expect(mockDb.execute).not.toHaveBeenCalled();
  });

  it('returns invalid_ingredients when any linked id does not exist', async () => {
    mockIngredientSelect([{ id: 1 }]);

    const result = await createProduct({
      name: 'New Product',
      price: '15.99',
      ingredientIds: [1, 2],
    });

    expect(result).toEqual({ ok: false, error: { code: 'invalid_ingredients' } });
    expect(mockDb.execute).not.toHaveBeenCalled();
  });

  it('dedupes ingredient ids and creates the product and links in one atomic statement', async () => {
    mockIngredientSelect([{ id: 1 }, { id: 2 }]);
    mockDb.execute.mockResolvedValue({ rows: [{ id: 7 }] } as any);

    const result = await createProduct({
      name: 'New Product',
      description: 'Product description',
      price: '15.99',
      available: true,
      ingredientIds: [1, 2, 1],
    });

    expect(result).toEqual({ ok: true, product: { id: 7 } });
    expect(mockDb.insert).not.toHaveBeenCalled();
    expect(mockDb.execute).toHaveBeenCalledTimes(1);
    const statement = sqlWalk(mockDb.execute.mock.calls[0][0]);
    expect(statement.text).toContain('new_product');
    expect(statement.text).toContain('new_links');
    expect(statement.text).toContain('product_ingredients');
    expect(statement.values.filter((value) => typeof value === 'number')).toEqual([1, 2]);
  });

  it('skips ingredient lookup and link CTE when no ingredients are selected', async () => {
    mockDb.execute.mockResolvedValue({ rows: [{ id: 1 }] } as any);

    const result = await createProduct({ name: 'New Product', price: '15.99' });

    expect(result).toEqual({ ok: true, product: { id: 1 } });
    expect(mockDb.select).not.toHaveBeenCalled();
    expect(sqlWalk(mockDb.execute.mock.calls[0][0]).text).not.toContain('new_links');
  });

  it('maps ingredient foreign-key races to invalid_ingredients', async () => {
    mockIngredientSelect([{ id: 1 }]);
    mockDb.execute.mockRejectedValueOnce(Object.assign(new Error('fk'), { code: '23503' }));

    await expect(
      createProduct({ name: 'New Product', price: '15.99', ingredientIds: [1] })
    ).resolves.toEqual({ ok: false, error: { code: 'invalid_ingredients' } });
  });

  it('propagates unexpected database failures', async () => {
    mockIngredientSelect([{ id: 1 }]);
    mockDb.execute.mockRejectedValueOnce(new Error('db connection lost'));

    await expect(
      createProduct({ name: 'New Product', price: '15.99', ingredientIds: [1] })
    ).rejects.toThrow('db connection lost');
  });

  it('fails loudly when the insert returns no row', async () => {
    mockDb.execute.mockResolvedValue({ rows: [] } as any);

    await expect(createProduct({ name: 'New Product', price: '15.99' })).rejects.toThrow(
      'Product creation returned no row'
    );
  });
});

describe('updateProduct', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('returns a validation failure for invalid input before touching the database', async () => {
    const result = await updateProduct(1, { price: '15.500' });

    expect(result).toEqual({
      ok: false,
      error: { code: 'validation', message: 'Price must be a valid positive number' },
    });
    expect(mockDb.select).not.toHaveBeenCalled();
    expect(mockDb.execute).not.toHaveBeenCalled();
  });

  it('returns invalid_ingredients when any linked id does not exist', async () => {
    mockIngredientSelect([{ id: 1 }]);

    const result = await updateProduct(1, { name: 'Updated', ingredientIds: [1, 2] });

    expect(result).toEqual({ ok: false, error: { code: 'invalid_ingredients' } });
    expect(mockDb.execute).not.toHaveBeenCalled();
  });

  it('returns not_found when the product row is missing', async () => {
    mockDb.execute.mockResolvedValue({ rows: [] } as any);

    await expect(updateProduct(999, { name: 'Updated' })).resolves.toEqual({
      ok: false,
      error: { code: 'not_found' },
    });
  });

  it('updates fields without a link transaction when ingredientIds is omitted', async () => {
    mockDb.execute.mockResolvedValue({ rows: [{ id: 1 }] } as any);

    await expect(updateProduct(1, { name: '  Updated   name ' })).resolves.toEqual({ ok: true });

    expect(mockDb.batch).not.toHaveBeenCalled();
    expect(mockDb.execute).toHaveBeenCalledTimes(1);
    const statement = sqlWalk(mockDb.execute.mock.calls[0][0]);
    expect(statement.values).toEqual(expect.arrayContaining(['Updated name', 1]));
  });

  it('replaces product fields and ingredient links atomically under a row lock', async () => {
    mockIngredientSelect([{ id: 3 }]);
    mockDb.execute.mockResolvedValue({ rows: [{ id: 1 }] } as any);
    mockDb.batch.mockResolvedValue([{ rows: [] }, { rows: [{ id: 1 }] }] as any);

    const result = await updateProduct(1, { name: 'Updated', ingredientIds: [3] });

    expect(result).toEqual({ ok: true });
    expect(mockDb.update).not.toHaveBeenCalled();
    expect(mockDb.delete).not.toHaveBeenCalled();
    expect(mockDb.insert).not.toHaveBeenCalled();
    expect(mockDb.batch).toHaveBeenCalledTimes(1);
    expect(mockDb.execute).toHaveBeenCalledTimes(2);
    expect(sqlWalk(mockDb.execute.mock.calls[0][0]).text).toContain('FOR UPDATE');
    const statement = sqlWalk(mockDb.execute.mock.calls[1][0]);
    expect(statement.text).toContain('deleted_links');
    expect(statement.text).toContain('inserted_links');
    expect(statement.text).toMatch(/name =/);
    const compiled = new PgDialect().sqlToQuery(mockDb.execute.mock.calls[1][0] as never);
    expect(compiled.sql).toMatch(/SET\s+"?name"?\s*=/);
    expect(compiled.sql).not.toMatch(/"products"\."name"\s*=/);
    expect(statement.values).toEqual(expect.arrayContaining(['Updated', 1, 3]));
  });

  it('returns not_found when the locked link replacement finds no product', async () => {
    mockIngredientSelect([{ id: 3 }]);
    mockDb.execute.mockResolvedValue({ rows: [] } as any);
    mockDb.batch.mockResolvedValue([{ rows: [] }, { rows: [] }] as any);

    await expect(updateProduct(999, { name: 'Updated', ingredientIds: [3] })).resolves.toEqual({
      ok: false,
      error: { code: 'not_found' },
    });
  });

  it('maps ingredient foreign-key races to invalid_ingredients', async () => {
    mockIngredientSelect([{ id: 1 }]);
    mockDb.execute.mockResolvedValue({ rows: [{ id: 1 }] } as any);
    mockDb.batch.mockRejectedValueOnce(Object.assign(new Error('fk'), { code: '23503' }));

    await expect(updateProduct(1, { name: 'Updated', ingredientIds: [1] })).resolves.toEqual({
      ok: false,
      error: { code: 'invalid_ingredients' },
    });
  });

  it('propagates unexpected database failures', async () => {
    mockDb.execute.mockRejectedValueOnce(new Error('db down secret'));

    await expect(updateProduct(1, { name: 'Updated' })).rejects.toThrow('db down secret');
  });
});

describe('archiveProduct', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('archives by marking the product unavailable', async () => {
    const returning = vi.fn().mockResolvedValue([{ id: 1 }]);
    mockDb.update.mockReturnValue({
      set: vi.fn().mockReturnValue({
        where: vi.fn().mockReturnValue({ returning }),
      }),
    } as any);

    await expect(archiveProduct(1)).resolves.toEqual({ ok: true });
    expect(mockDb.update).toHaveBeenCalledTimes(1);
    expect(mockDb.delete).not.toHaveBeenCalled();
  });

  it('returns not_found when the product does not exist', async () => {
    mockDb.update.mockReturnValue({
      set: vi.fn().mockReturnValue({
        where: vi.fn().mockReturnValue({
          returning: vi.fn().mockResolvedValue([]),
        }),
      }),
    } as any);

    await expect(archiveProduct(999)).resolves.toEqual({
      ok: false,
      error: { code: 'not_found' },
    });
  });

  it('propagates unexpected database failures', async () => {
    mockDb.update.mockReturnValue({
      set: vi.fn().mockReturnValue({
        where: vi.fn().mockReturnValue({
          returning: vi.fn().mockRejectedValue(new Error('archive unavailable')),
        }),
      }),
    } as any);

    await expect(archiveProduct(1)).rejects.toThrow('archive unavailable');
  });
});
