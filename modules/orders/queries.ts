import { and, asc, desc, eq, gte, isNull, lt, ne, type SQL } from 'drizzle-orm';
import { unstable_cache as cache } from 'next/cache';
import { getTranslations } from 'next-intl/server';

import { db } from '@/db/drizzle';
import { orders, roles, userRoles, users } from '@/db/schema';
import { USER_ROLES } from '@/types/auth';
import { requireOperationalRole } from '@/lib/auth/guards';
import { hasDeliveryRole } from '@/lib/auth/roles';
import { getSession } from '@/lib/auth/session';
import { businessDayWindow } from '@/lib/dates';
import { isDemoMode } from '@/lib/demo';
import { mapOrder } from '@/modules/orders/mappers';
import { orderWith } from '@/modules/orders/order-query';
import { ORDER_STATUS, ORDER_TYPE, type DashboardOrderView } from '@/modules/orders/types';

export interface DeliveryDriverOption {
  id: string;
  name: string;
}

/** Active delivery-role accounts offered in the order assignment picker. */
export async function listDeliveryDrivers(): Promise<DeliveryDriverOption[]> {
  const rows = await db
    .select({ id: users.id, name: users.name })
    .from(users)
    .innerJoin(userRoles, eq(users.id, userRoles.userId))
    .innerJoin(roles, eq(userRoles.roleId, roles.id))
    .where(and(eq(roles.name, USER_ROLES.DELIVERY), isNull(users.deletedAt)))
    .orderBy(asc(users.name));

  const drivers = new Map<string, DeliveryDriverOption>();
  for (const row of rows) drivers.set(row.id, row);
  return Array.from(drivers.values());
}

/** Liveness check: the user is an active (not deactivated) delivery-role account. */
export async function isActiveDeliveryDriver(userId: string): Promise<boolean> {
  const [row] = await db
    .select({ id: users.id })
    .from(users)
    .innerJoin(userRoles, eq(users.id, userRoles.userId))
    .innerJoin(roles, eq(userRoles.roleId, roles.id))
    .where(and(eq(users.id, userId), isNull(users.deletedAt), eq(roles.name, USER_ROLES.DELIVERY)))
    .limit(1);
  return Boolean(row);
}

/**
 * Orders assigned to the signed-in delivery driver (active assignments and
 * completed deliveries). Returns nothing for any other role or deactivated account.
 */
export async function findDriverOrders(): Promise<DashboardOrderView[]> {
  const user = await getSession();
  if (!user || !hasDeliveryRole(user.roles)) return [];
  if (!(await isActiveDeliveryDriver(user.id))) return [];

  const rows = await db.query.orders.findMany({
    where: and(
      eq(orders.deliveredById, user.id),
      eq(orders.orderType, ORDER_TYPE.DELIVERY),
      ne(orders.status, ORDER_STATUS.CANCELLED)
    ),
    with: orderWith,
    orderBy: desc(orders.createdAt),
  });

  return rows.map(mapOrder);
}

async function assertOperational() {
  const guard = await requireOperationalRole();
  if (!guard.ok) {
    const t = await getTranslations('Features.orders.errors');
    throw new Error(t('unauthorized'));
  }
  return guard.user;
}

async function queryOrders(options: { where?: SQL; limit?: number; offset?: number }) {
  return db.query.orders.findMany({
    where: options.where,
    with: orderWith,
    orderBy: desc(orders.createdAt),
    limit: options.limit,
    offset: options.offset,
  });
}

async function loadOrders(date?: Date, limit?: number): Promise<DashboardOrderView[]> {
  // Business-day window as UTC instants (exclusive end); server-local
  // setHours would bucket late-evening orders into the next day.
  const dayWindow = date ? businessDayWindow(date) : undefined;
  const where = dayWindow
    ? and(gte(orders.createdAt, dayWindow.start), lt(orders.createdAt, dayWindow.end))
    : undefined;

  const allOrders = await queryOrders({ where, limit });
  return allOrders.map(mapOrder);
}

const cachedFindAll = cache(loadOrders, ['orders-findAll'], {
  tags: ['orders'],
  revalidate: 30,
});

export async function findAll(date?: Date, limit?: number): Promise<DashboardOrderView[]> {
  await assertOperational();
  const t = await getTranslations('Features.orders.errors');
  try {
    // External demo reseeds write to the DB directly and cannot invalidate
    // this process's cache tag, so the public showcase always reads live.
    if (isDemoMode()) return await loadOrders(date, limit);
    return await cachedFindAll(date, limit);
  } catch (_error) {
    throw new Error(t('noOrders'));
  }
}
