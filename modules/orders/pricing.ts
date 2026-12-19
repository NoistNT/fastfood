import type { NewOrderRequestItem } from '@/modules/orders/types';

import { and, eq, inArray } from 'drizzle-orm';

import { db } from '@/db/drizzle';
import { products } from '@/db/schema';
import { moneyToCents } from '@/lib/validation';

export class InvalidOrderProductError extends Error {
  readonly productIds: number[];

  constructor(productIds: number[]) {
    super(`Invalid product IDs: ${productIds.join(', ')}`);
    this.name = 'InvalidOrderProductError';
    this.productIds = productIds;
  }
}

// Single source of truth for order totals across staff intake:
// amounts derive from catalog prices only, never from client input.
export function calculateOrderTotal(subtotal: string, deliveryFee: string | null): string {
  const subtotalCents = moneyToCents(subtotal) ?? Math.round(parseFloat(subtotal) * 100);
  const feeCents = deliveryFee
    ? (moneyToCents(deliveryFee) ?? Math.round(parseFloat(deliveryFee) * 100))
    : 0;
  return ((subtotalCents + feeCents) / 100).toFixed(2);
}

export async function computeOrderTotal(items: NewOrderRequestItem[]): Promise<string> {
  const productIds = items.map((item) => item.productId);
  const catalog = await db
    .select({ id: products.id, price: products.price, available: products.available })
    .from(products)
    .where(and(inArray(products.id, productIds), eq(products.available, true)));

  const priceCentsById = new Map<number, number>();
  for (const product of catalog) {
    if (product.available === false) continue;
    const cents = moneyToCents(product.price);
    if (cents === null) continue;
    priceCentsById.set(product.id, cents);
  }
  const invalidProductIds = [...new Set(productIds)].filter((id) => !priceCentsById.has(id));
  if (invalidProductIds.length > 0) {
    throw new InvalidOrderProductError(invalidProductIds);
  }

  let subtotalCents = 0;
  for (const item of items) {
    subtotalCents += priceCentsById.get(item.productId)! * item.quantity;
  }
  return (subtotalCents / 100).toFixed(2);
}
