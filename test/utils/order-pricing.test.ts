import { beforeEach, describe, expect, it, vi } from 'vitest';

const catalogRows = vi.fn();

vi.mock('@/db/drizzle', () => ({
  db: {
    select: () => ({
      from: () => ({
        where: async () => catalogRows(),
      }),
    }),
  },
}));

import { InvalidMoneyError } from '@/lib/money';
import { calculateOrderTotal, computeOrderTotal, priceOrderItems } from '@/modules/orders/pricing';

describe('computeOrderTotal', () => {
  beforeEach(() => {
    catalogRows.mockReset();
    catalogRows.mockResolvedValue([
      { id: 1, price: '10.50', available: true },
      { id: 2, price: '2.00', available: true },
    ]);
  });

  it('computes totals from catalog prices only', async () => {
    const total = await computeOrderTotal([
      { productId: 1, quantity: 2 },
      { productId: 2, quantity: 3 },
    ]);

    expect(total).toBe('27.00');
  });

  it('sums repeated line items for the same product', async () => {
    const total = await computeOrderTotal([
      { productId: 2, quantity: 1 },
      { productId: 2, quantity: 4 },
    ]);

    expect(total).toBe('10.00');
  });

  it('adds the delivery fee to the food subtotal without float drift', () => {
    expect(calculateOrderTotal('25.50', '3.50')).toBe('29.00');
    expect(calculateOrderTotal('10.99', '0.01')).toBe('11.00');
    expect(calculateOrderTotal('10.99', null)).toBe('10.99');
  });

  it('rejects unknown product ids', async () => {
    await expect(computeOrderTotal([{ productId: 99, quantity: 1 }])).rejects.toThrow(
      /Invalid product IDs/
    );
  });

  it('rejects unavailable products', async () => {
    catalogRows.mockResolvedValue([
      { id: 1, price: '10.50', available: true },
      { id: 2, price: '2.00', available: false },
    ]);

    await expect(computeOrderTotal([{ productId: 2, quantity: 1 }])).rejects.toThrow(
      /Invalid product IDs: 2/
    );
  });

  it('computes the subtotal in integer cents without float drift', async () => {
    catalogRows.mockResolvedValue([{ id: 1, price: '0.10', available: true }]);

    await expect(computeOrderTotal([{ productId: 1, quantity: 3 }])).resolves.toBe('0.30');
  });

  it('rejects malformed catalog prices and subtotals beyond the column bound', async () => {
    catalogRows.mockResolvedValue([{ id: 1, price: 'not-money', available: true }]);
    await expect(priceOrderItems([{ productId: 1, quantity: 1 }])).rejects.toBeInstanceOf(
      InvalidMoneyError
    );

    catalogRows.mockResolvedValue([{ id: 1, price: '99999999.99', available: true }]);
    await expect(priceOrderItems([{ productId: 1, quantity: 2 }])).rejects.toBeInstanceOf(
      InvalidMoneyError
    );
  });

  it('returns normalized catalog unit-price snapshots alongside the subtotal', async () => {
    catalogRows.mockResolvedValue([
      { id: 1, price: '10.5', available: true },
      { id: 2, price: '2', available: true },
    ]);

    await expect(
      priceOrderItems([
        { productId: 1, quantity: 2 },
        { productId: 2, quantity: 3 },
      ])
    ).resolves.toEqual({
      subtotal: '27.00',
      items: [
        { productId: 1, quantity: 2, unitPrice: '10.50' },
        { productId: 2, quantity: 3, unitPrice: '2.00' },
      ],
    });
  });
});
