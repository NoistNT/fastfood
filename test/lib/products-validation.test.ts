import { describe, expect, it, vi } from 'vitest';

import {
  createProductSchema,
  updateProductSchema,
  validateIngredientIds,
} from '@/modules/products/validation';

function fakeDb(foundRows: { id: number }[]) {
  return {
    select: vi.fn().mockReturnValue({
      from: vi.fn().mockReturnValue({
        where: vi.fn().mockResolvedValue(foundRows),
      }),
    }),
  } as never;
}

describe('product validation', () => {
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

describe('validateIngredientIds', () => {
  it('dedupes and returns valid ids', async () => {
    const dbClient = fakeDb([{ id: 1 }, { id: 2 }]);
    await expect(validateIngredientIds(dbClient, [1, 2, 1])).resolves.toEqual([1, 2]);
  });

  it('returns an empty list without querying when there are no ids', async () => {
    const dbClient = fakeDb([]);
    await expect(validateIngredientIds(dbClient, [])).resolves.toEqual([]);
  });

  it('returns null when any id is missing', async () => {
    const dbClient = fakeDb([{ id: 1 }]);
    await expect(validateIngredientIds(dbClient, [1, 2])).resolves.toBeNull();
  });
});
