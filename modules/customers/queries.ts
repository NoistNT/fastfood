import type { CustomerRow } from '@/modules/customers/types';

import { and, count, desc, eq, isNull } from 'drizzle-orm';

import { db } from '@/db/drizzle';
import { customers, orders } from '@/db/schema';
import { attachCustomerAddresses, customerColumns } from '@/modules/customers/customers';

export interface CustomerRecentOrder {
  id: string;
  total: string;
  status: string;
  createdAt: Date;
}

const customerDirectoryColumns = {
  ...customerColumns,
  createdAt: customers.createdAt,
  updatedAt: customers.updatedAt,
} as const;

/** Live customers for the client-side directory, ordered by name. */
export async function listCustomers(): Promise<CustomerRow[]> {
  const rows = await db
    .select(customerDirectoryColumns)
    .from(customers)
    .where(isNull(customers.deletedAt))
    .orderBy(customers.name);
  return attachCustomerAddresses(rows);
}

export async function getCustomerById(id: string): Promise<CustomerRow | null> {
  const [customer] = await db
    .select(customerDirectoryColumns)
    .from(customers)
    .where(and(eq(customers.id, id), isNull(customers.deletedAt)))
    .limit(1);

  if (!customer) return null;
  const [hydrated] = await attachCustomerAddresses([customer]);
  return hydrated ?? null;
}

export async function getRecentCustomerOrders(
  customerId: string,
  limit = 10
): Promise<CustomerRecentOrder[]> {
  return db
    .select({
      id: orders.id,
      total: orders.total,
      status: orders.status,
      createdAt: orders.createdAt,
    })
    .from(orders)
    .where(eq(orders.customerId, customerId))
    .orderBy(desc(orders.createdAt))
    .limit(limit);
}

/** Total number of orders placed by a customer. */
export async function getCustomerOrderCount(customerId: string): Promise<number> {
  const [row] = await db
    .select({ value: count() })
    .from(orders)
    .where(eq(orders.customerId, customerId));

  return Number(row?.value ?? 0);
}
