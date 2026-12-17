import { and, desc, eq, ilike, isNull, like, or } from 'drizzle-orm';

import { db } from '@/db/drizzle';
import { customers, orders } from '@/db/schema';
import { normalizePhoneNumber } from '@/lib/phone';
import { escapeLikePattern } from '@/modules/customers/customers';

export interface CustomerListItem {
  id: string;
  name: string;
  phoneNumber: string | null;
  address: string | null;
  notes: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface CustomerRecentOrder {
  id: string;
  total: string;
  status: string;
  createdAt: Date;
}

/** Live customers for the directory list, optionally filtered by name/phone. */
export async function listCustomers(search?: string): Promise<CustomerListItem[]> {
  const query = search?.trim();
  let searchCondition;
  if (query) {
    const digits = normalizePhoneNumber(query);
    const pattern = `%${escapeLikePattern(query)}%`;
    const conditions = [ilike(customers.name, pattern)];
    if (digits) conditions.push(like(customers.phoneNumber, `%${digits}%`));
    searchCondition = or(...conditions);
  }

  return db
    .select({
      id: customers.id,
      name: customers.name,
      phoneNumber: customers.phoneNumber,
      address: customers.address,
      notes: customers.notes,
      createdAt: customers.createdAt,
      updatedAt: customers.updatedAt,
    })
    .from(customers)
    .where(and(isNull(customers.deletedAt), searchCondition))
    .orderBy(customers.name);
}

export async function getCustomerById(id: string): Promise<CustomerListItem | null> {
  const [customer] = await db
    .select({
      id: customers.id,
      name: customers.name,
      phoneNumber: customers.phoneNumber,
      address: customers.address,
      notes: customers.notes,
      createdAt: customers.createdAt,
      updatedAt: customers.updatedAt,
    })
    .from(customers)
    .where(and(eq(customers.id, id), isNull(customers.deletedAt)))
    .limit(1);

  return customer ?? null;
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
