import type { NewOrderRequestItem } from '@/modules/orders/types';

import { and, eq, inArray } from 'drizzle-orm';

import { db } from '@/db/drizzle';
import { products } from '@/db/schema';
import {
  InvalidMoneyError,
  isValidMoney,
  lineSubtotal,
  normalizeMoney,
  orderTotal,
  sumMoney,
} from '@/lib/money';

export class InvalidOrderProductError extends Error {
  readonly productIds: number[];

  constructor(productIds: number[]) {
    super(`Invalid product IDs: ${productIds.join(', ')}`);
    this.name = 'InvalidOrderProductError';
    this.productIds = productIds;
  }
}

export interface PricedOrderItem {
  productId: number;
  quantity: number;
  /** Catalog price snapshot to persist on the order item at intake. */
  unitPrice: string;
}

export interface OrderPricing {
  subtotal: string;
  items: PricedOrderItem[];
}

// Single source of truth for order totals across staff intake:
// amounts derive from catalog prices only, never from client input.
export function calculateOrderTotal(subtotal: string, deliveryFee: string | null): string {
  return orderTotal(subtotal, deliveryFee);
}

export async function priceOrderItems(items: NewOrderRequestItem[]): Promise<OrderPricing> {
  const productIds = items.map((item) => item.productId);
  const catalog = await db
    .select({ id: products.id, price: products.price, available: products.available })
    .from(products)
    .where(and(inArray(products.id, productIds), eq(products.available, true)));

  const priceById = new Map<number, string>();
  for (const product of catalog) {
    if (product.available === false) continue;
    priceById.set(product.id, normalizeMoney(product.price));
  }
  const invalidProductIds = [...new Set(productIds)].filter((id) => !priceById.has(id));
  if (invalidProductIds.length > 0) {
    throw new InvalidOrderProductError(invalidProductIds);
  }

  const pricedItems = items.map(({ productId, quantity }) => ({
    productId,
    quantity,
    unitPrice: priceById.get(productId)!,
  }));
  const subtotal = sumMoney(pricedItems.map((item) => lineSubtotal(item.unitPrice, item.quantity)));
  if (!isValidMoney(subtotal)) throw new InvalidMoneyError(subtotal);
  return { subtotal, items: pricedItems };
}

/** Compatibility wrapper returning the catalog-derived subtotal. */
export async function computeOrderTotal(items: NewOrderRequestItem[]): Promise<string> {
  const { subtotal } = await priceOrderItems(items);
  return subtotal;
}
