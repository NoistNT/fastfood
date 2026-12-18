import { and, asc, desc, eq, isNull, ne } from 'drizzle-orm';

import { db } from '@/db/drizzle';
import { orders, roles, userRoles, users } from '@/db/schema';
import { USER_ROLES } from '@/types/auth';
import { hasDeliveryRole } from '@/lib/auth/roles';
import { getSession } from '@/lib/auth/session';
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
