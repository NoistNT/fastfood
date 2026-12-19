import { beforeEach, describe, expect, it, vi } from 'vitest';

const executeMock = vi.fn();
const selectResults: unknown[][] = [];
const selectMock = vi.fn();

vi.mock('@/db/drizzle', () => ({
  db: {
    execute: (...args: unknown[]) => executeMock(...args),
    select: (...args: unknown[]) => {
      selectMock(...args);
      const rows = selectResults.shift() ?? [];
      const builder = {
        from: () => builder,
        where: () => builder,
        limit: async () => rows,
        then: (resolve: (rows: unknown[]) => unknown, reject: (e: unknown) => unknown) =>
          Promise.resolve(rows).then(resolve, reject),
      };
      return builder;
    },
  },
}));

import { adjustStock, deductInventoryForOrder } from '@/lib/inventory-management';
import { sqlWalk } from '@/test/utils/sql-helpers';

const INVENTORY_ID = '550e8400-e29b-41d4-a716-446655440010';
const ACTOR_ID = '550e8400-e29b-41d4-a716-446655440000';

describe('adjustStock', () => {
  beforeEach(() => {
    executeMock.mockReset();
    selectMock.mockReset();
    selectResults.length = 0;
  });

  it('clamps stock and records the applied movement in one atomic statement', async () => {
    executeMock.mockResolvedValue({
      rows: [{ id: INVENTORY_ID, previous_quantity: 5, new_quantity: 0, adjustment: -5 }],
    });

    const result = await adjustStock({
      inventoryId: INVENTORY_ID,
      delta: -10,
      type: 'out',
      reason: 'Manual out',
      actorId: ACTOR_ID,
    });

    expect(result).toEqual({
      inventoryId: INVENTORY_ID,
      previousQuantity: 5,
      newQuantity: 0,
      adjustment: -5,
    });
    expect(executeMock).toHaveBeenCalledTimes(1);
    const sql = sqlWalk(executeMock.mock.calls[0][0]);
    expect(sql.text).toContain('FOR UPDATE');
    expect(sql.text).toContain('GREATEST');
    expect(sql.text).toContain('inventory_movements');
    expect(sql.text).toContain('new_quantity - previous_quantity');
    expect(sql.values).toEqual(
      expect.arrayContaining([INVENTORY_ID, -10, 'out', 'Manual out', ACTOR_ID])
    );
  });

  it('returns null when the inventory row does not exist', async () => {
    executeMock.mockResolvedValue({ rows: [] });

    await expect(
      adjustStock({
        inventoryId: INVENTORY_ID,
        delta: 10,
        type: 'in',
        reason: 'Manual in',
        actorId: ACTOR_ID,
      })
    ).resolves.toBeNull();
  });
});

describe('deductInventoryForOrder', () => {
  beforeEach(() => {
    executeMock.mockReset();
    selectMock.mockReset();
    selectResults.length = 0;
  });

  it('deducts stock and records the movement in one atomic statement', async () => {
    selectResults.push([{ productId: 7, quantity: 2 }], [{ productId: 7, ingredientId: 3 }]);
    executeMock.mockResolvedValue({
      rows: [
        {
          ingredient_id: 3,
          requested: 2,
          available: 5,
          deducted: true,
          inventory_id: 'inv-3',
          applied: -2,
        },
      ],
    });

    const result = await deductInventoryForOrder('order-1');

    expect(result).toEqual({
      applied: [{ inventoryId: 'inv-3', ingredientId: 3, delta: -2 }],
      shortfalls: [],
    });
    expect(selectMock).toHaveBeenCalledTimes(2);
    // One statement for every ingredient — no window between deduction and ledger.
    expect(executeMock).toHaveBeenCalledTimes(1);
    const sql = sqlWalk(executeMock.mock.calls[0][0]);
    expect(sql.text).toContain('FOR UPDATE');
    expect(sql.text).toContain('inventory_movements');
    expect(sql.text).toContain('>= requirements.requested');
    expect(sql.text).toContain("'order'");
    expect(sql.text).toContain('-requested');
    expect(sql.values).toEqual(expect.arrayContaining([3, 2, 'Order order-1', 'order-1']));
  });

  it('aggregates repeated ingredient requirements into one row per ingredient', async () => {
    selectResults.push(
      [
        { productId: 7, quantity: 2 },
        { productId: 8, quantity: 1 },
      ],
      [
        { productId: 7, ingredientId: 4 },
        { productId: 7, ingredientId: 3 },
        { productId: 8, ingredientId: 3 },
      ]
    );
    executeMock.mockResolvedValue({
      rows: [
        {
          ingredient_id: 3,
          requested: 3,
          available: 10,
          deducted: true,
          inventory_id: 'inv-3',
          applied: -3,
        },
        {
          ingredient_id: 4,
          requested: 2,
          available: 10,
          deducted: true,
          inventory_id: 'inv-4',
          applied: -2,
        },
      ],
    });

    const result = await deductInventoryForOrder('order-1');

    expect(result).toEqual({
      applied: [
        { inventoryId: 'inv-3', ingredientId: 3, delta: -3 },
        { inventoryId: 'inv-4', ingredientId: 4, delta: -2 },
      ],
      shortfalls: [],
    });
    expect(executeMock).toHaveBeenCalledTimes(1);
    const sql = sqlWalk(executeMock.mock.calls[0][0]);
    // Requirements are aggregated and sorted by ingredient id: (3, 3), (4, 2).
    expect(sql.values.slice(0, 4)).toEqual([3, 3, 4, 2]);
  });

  it('reports a shortfall and records nothing for an ingredient with insufficient stock', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    selectResults.push([{ productId: 7, quantity: 2 }], [{ productId: 7, ingredientId: 3 }]);
    executeMock.mockResolvedValue({
      rows: [
        {
          ingredient_id: 3,
          requested: 2,
          available: 1,
          deducted: false,
          inventory_id: 'inv-3',
          applied: 0,
        },
      ],
    });

    const result = await deductInventoryForOrder('order-1');

    expect(result).toEqual({
      applied: [],
      shortfalls: [{ ingredientId: 3, requested: 2, available: 1 }],
    });
    expect(executeMock).toHaveBeenCalledTimes(1);
    expect(errorSpy).toHaveBeenCalledWith('[inventory] Insufficient stock for order ingredient', {
      orderId: 'order-1',
      ingredientId: 3,
      requested: 2,
      available: 1,
    });
    errorSpy.mockRestore();
  });

  it('reports missing inventory rows as zero available', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    selectResults.push([{ productId: 7, quantity: 2 }], [{ productId: 7, ingredientId: 3 }]);
    executeMock.mockResolvedValue({
      rows: [
        {
          ingredient_id: 3,
          requested: 2,
          available: 0,
          deducted: false,
          inventory_id: null,
          applied: 0,
        },
      ],
    });

    const result = await deductInventoryForOrder('order-1');

    expect(result).toEqual({
      applied: [],
      shortfalls: [{ ingredientId: 3, requested: 2, available: 0 }],
    });
    errorSpy.mockRestore();
  });

  it('applies sufficient ingredients and reports shortfalls in the same statement', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    selectResults.push(
      [{ productId: 7, quantity: 2 }],
      [
        { productId: 7, ingredientId: 3 },
        { productId: 7, ingredientId: 4 },
      ]
    );
    executeMock.mockResolvedValue({
      rows: [
        {
          ingredient_id: 3,
          requested: 2,
          available: 10,
          deducted: true,
          inventory_id: 'inv-3',
          applied: -2,
        },
        {
          ingredient_id: 4,
          requested: 2,
          available: 1,
          deducted: false,
          inventory_id: 'inv-4',
          applied: 0,
        },
      ],
    });

    const result = await deductInventoryForOrder('order-1');

    expect(result).toEqual({
      applied: [{ inventoryId: 'inv-3', ingredientId: 3, delta: -2 }],
      shortfalls: [{ ingredientId: 4, requested: 2, available: 1 }],
    });
    expect(executeMock).toHaveBeenCalledTimes(1);
    errorSpy.mockRestore();
  });

  it('fails the whole deduction in one statement with no partial per-ingredient writes', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    selectResults.push(
      [
        { productId: 7, quantity: 2 },
        { productId: 8, quantity: 1 },
      ],
      [
        { productId: 7, ingredientId: 3 },
        { productId: 7, ingredientId: 4 },
        { productId: 8, ingredientId: 3 },
      ]
    );
    executeMock.mockRejectedValue(new Error('db down'));

    await expect(deductInventoryForOrder('order-1')).rejects.toThrow('Inventory deduction failed');

    // Earlier ingredients cannot have been deducted: the single statement
    // fails atomically and never issues per-ingredient follow-up writes.
    expect(executeMock).toHaveBeenCalledTimes(1);
    expect(errorSpy).toHaveBeenCalledWith(
      '[inventory] Order inventory deduction failed',
      expect.objectContaining({ orderId: 'order-1', errorName: 'Error' })
    );
    expect(JSON.stringify(errorSpy.mock.calls[0])).not.toContain('db down');
    errorSpy.mockRestore();
  });

  it('does nothing when no product ingredients are linked', async () => {
    selectResults.push([{ productId: 7, quantity: 2 }], []);

    const result = await deductInventoryForOrder('order-1');

    expect(result).toEqual({ applied: [], shortfalls: [] });
    expect(executeMock).not.toHaveBeenCalled();
  });
});
