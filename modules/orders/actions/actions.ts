'use server';

import { and, count, desc, eq, gte, lt, ne, notInArray, sql, type SQL } from 'drizzle-orm';
import { getTranslations } from 'next-intl/server';
import { updateTag, unstable_cache as cache } from 'next/cache';

import { db } from '@/db/drizzle';
import {
  orders,
  orderPaymentHistory,
  orderStatusHistory,
  roles,
  userRoles,
  users,
} from '@/db/schema';
import { businessDayWindow } from '@/lib/dates';
import { USER_ROLES } from '@/types/auth';
import { requireDeliveryRole, requireOperationalRole } from '@/lib/auth/guards';
import { assertDemoActionLimit } from '@/lib/demo-guard';
import { canTransition, isValidStatus } from '@/modules/orders/helpers';
import { orderWith } from '@/modules/orders/order-query';
import { mapOrder } from '@/modules/orders/mappers';
import { isValidDeliveryFee } from '@/modules/orders/delivery-fee';
import { calculateOrderTotal } from '@/modules/orders/pricing';
import { isActiveDeliveryDriver } from '@/modules/orders/queries';
import {
  ORDER_STATUS,
  ORDER_TYPE,
  PAYMENT_STATUS,
  type DashboardOrderView,
  type OrderStatus,
  type PaymentStatus,
} from '@/modules/orders/types';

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

export async function findAll(date?: Date, limit?: number): Promise<DashboardOrderView[]> {
  await assertOperational();
  const t = await getTranslations('Features.orders.errors');
  try {
    return await cachedFindAll(date, limit);
  } catch (_error) {
    throw new Error(t('noOrders'));
  }
}

const cachedFindAll = cache(
  async (date?: Date, limit?: number): Promise<DashboardOrderView[]> => {
    // Business-day window as UTC instants (exclusive end); server-local
    // setHours would bucket late-evening orders into the next day.
    const dayWindow = date ? businessDayWindow(date) : undefined;
    const where = dayWindow
      ? and(gte(orders.createdAt, dayWindow.start), lt(orders.createdAt, dayWindow.end))
      : undefined;

    const allOrders = await queryOrders({ where, limit });
    return allOrders.map(mapOrder);
  },
  ['orders-findAll'],
  { tags: ['orders'] }
);

export const updateStatus = async (orderId: string, newStatus: OrderStatus) => {
  const user = await assertOperational();
  await assertDemoActionLimit();
  const t = await getTranslations('Features.orders.errors');
  if (!isValidStatus(newStatus)) throw new Error(t('invalidStatus'));

  let order: Awaited<ReturnType<typeof db.query.orders.findFirst>>;
  try {
    order = await db.query.orders.findFirst({ where: eq(orders.id, orderId) });
  } catch (_error) {
    throw new Error(t('updateStatusError', { orderId }));
  }
  if (!order) throw new Error(t('orderNotFound'));
  if (!canTransition(order.status, newStatus)) throw new Error(t('invalidTransition'));
  if (order.orderType === ORDER_TYPE.DELIVERY) {
    if (
      order.deliveryFee === null &&
      (newStatus === ORDER_STATUS.READY || newStatus === ORDER_STATUS.COMPLETED)
    ) {
      throw new Error(t('deliveryFeeRequired'));
    }
    if (newStatus === ORDER_STATUS.COMPLETED) {
      if (!order.deliveredById) throw new Error(t('deliveryDriverRequired'));
      if (!(await isActiveDeliveryDriver(order.deliveredById))) {
        throw new Error(t('deliveryDriverInvalid'));
      }
    }
  }

  try {
    // Single data-modifying CTE: the conditional UPDATE re-guards status,
    // fee, and driver at write time and feeds the history INSERT (neon-http
    // has no interactive transactions).
    const result = await db.execute(sql`
      WITH updated AS (
        UPDATE ${orders}
        SET status = CAST(${newStatus} AS order_status), updated_at = now()
        WHERE ${orders.id} = ${orderId}
          AND ${orders.status} = CAST(${order.status} AS order_status)
          AND (
            CAST(${newStatus} AS order_status) NOT IN ('ready', 'completed')
            OR ${orders.orderType} <> CAST(${ORDER_TYPE.DELIVERY} AS order_type)
            OR ${orders.deliveryFee} IS NOT NULL
          )
          AND (
            CAST(${newStatus} AS order_status) <> 'completed'
            OR ${orders.orderType} <> CAST(${ORDER_TYPE.DELIVERY} AS order_type)
            OR ${orders.deliveredById} IS NOT NULL
          )
        RETURNING id
      )
      INSERT INTO ${orderStatusHistory} (order_id, status, changed_by_id)
      SELECT id, CAST(${newStatus} AS order_status), ${user.id} FROM updated
      RETURNING order_id
    `);
    if (result.rows.length === 0) throw new Error(t('invalidTransition'));
  } catch (error) {
    if (error instanceof Error && error.message === t('invalidTransition')) throw error;
    throw new Error(t('updateStatusError', { orderId }));
  }

  updateTag('orders');

  return { success: true };
};

export const assignDeliveryDriver = async (orderId: string, driverId: string | null) => {
  await assertOperational();
  await assertDemoActionLimit();
  const t = await getTranslations('Features.orders.errors');

  const order = await db.query.orders.findFirst({ where: eq(orders.id, orderId) });
  if (!order) throw new Error(t('orderNotFound'));
  if (order.orderType !== ORDER_TYPE.DELIVERY) throw new Error(t('assignmentNotDelivery'));
  if (order.status === ORDER_STATUS.COMPLETED || order.status === ORDER_STATUS.CANCELLED) {
    throw new Error(t('assignmentLocked'));
  }

  if (driverId && !(await isActiveDeliveryDriver(driverId))) {
    throw new Error(t('deliveryDriverInvalid'));
  }

  try {
    // Re-guard terminal state and active-driver liveness inside the write so a
    // concurrent completion/deactivation cannot slip between check and update.
    const result = await db.execute(sql`
      UPDATE ${orders}
      SET delivered_by_id = ${driverId}, updated_at = now()
      WHERE ${orders.id} = ${orderId}
        AND ${orders.orderType} = CAST(${ORDER_TYPE.DELIVERY} AS order_type)
        AND ${orders.status} NOT IN (
          CAST(${ORDER_STATUS.COMPLETED} AS order_status),
          CAST(${ORDER_STATUS.CANCELLED} AS order_status)
        )
        AND (
          ${driverId}::uuid IS NULL
          OR EXISTS (
            SELECT 1
            FROM ${users}
            INNER JOIN ${userRoles} ON ${userRoles.userId} = ${users.id}
            INNER JOIN ${roles} ON ${roles.id} = ${userRoles.roleId}
            WHERE ${users.id} = ${driverId}
              AND ${users.deletedAt} IS NULL
              AND ${roles.name} = ${USER_ROLES.DELIVERY}
          )
        )
      RETURNING id
    `);
    if (result.rows.length === 0) throw new Error(t('assignmentLocked'));
  } catch (error) {
    if (error instanceof Error && error.message === t('assignmentLocked')) throw error;
    throw new Error(t('updateStatusError', { orderId }));
  }
  updateTag('orders');
  return { success: true };
};

export const markOrderDelivered = async (orderId: string) => {
  const guard = await requireDeliveryRole();
  const t = await getTranslations('Features.orders.errors');
  if (!guard.ok) throw new Error(t('unauthorized'));
  await assertDemoActionLimit();
  if (!(await isActiveDeliveryDriver(guard.user.id))) throw new Error(t('unauthorized'));

  const order = await db.query.orders.findFirst({ where: eq(orders.id, orderId) });
  if (!order) throw new Error(t('orderNotFound'));
  if (order.deliveredById !== guard.user.id) throw new Error(t('notAssignedToDriver'));
  if (order.orderType !== ORDER_TYPE.DELIVERY) throw new Error(t('assignmentNotDelivery'));
  if (order.deliveryFee === null) throw new Error(t('deliveryFeeRequired'));
  if (!canTransition(order.status, ORDER_STATUS.COMPLETED)) {
    throw new Error(t('invalidTransition'));
  }

  try {
    const result = await db.execute(sql`
      WITH updated AS (
        UPDATE ${orders}
        SET status = CAST(${ORDER_STATUS.COMPLETED} AS order_status), updated_at = now()
        WHERE ${orders.id} = ${orderId}
          AND ${orders.deliveredById} = ${guard.user.id}
          AND ${orders.orderType} = CAST(${ORDER_TYPE.DELIVERY} AS order_type)
          AND ${orders.status} = CAST(${ORDER_STATUS.READY} AS order_status)
          AND ${orders.deliveryFee} IS NOT NULL
        RETURNING id
      )
      INSERT INTO ${orderStatusHistory} (order_id, status, changed_by_id)
      SELECT id, CAST(${ORDER_STATUS.COMPLETED} AS order_status), ${guard.user.id} FROM updated
      RETURNING order_id
    `);
    if (result.rows.length === 0) throw new Error(t('invalidTransition'));
  } catch (error) {
    if (error instanceof Error && error.message === t('invalidTransition')) throw error;
    throw new Error(t('updateStatusError', { orderId }));
  }
  updateTag('orders');
  return { success: true };
};

export const updatePaymentStatus = async (orderId: string, paymentStatus: PaymentStatus) => {
  const user = await assertOperational();
  await assertDemoActionLimit();
  const t = await getTranslations('Features.orders.errors');
  if (!Object.values(PAYMENT_STATUS).includes(paymentStatus)) {
    throw new Error(t('invalidPaymentStatus'));
  }

  try {
    const result = await db.execute(sql`
      WITH updated AS (
        UPDATE ${orders}
        SET payment_status = CAST(${paymentStatus} AS payment_status), updated_at = now()
        WHERE ${orders.id} = ${orderId}
        RETURNING id
      )
      INSERT INTO ${orderPaymentHistory} (order_id, payment_status, changed_by_id)
      SELECT id, CAST(${paymentStatus} AS payment_status), ${user.id} FROM updated
      RETURNING order_id
    `);
    if (result.rows.length === 0) throw new Error(t('orderNotFound'));
  } catch (error) {
    if (error instanceof Error && error.message === t('orderNotFound')) throw error;
    throw new Error(t('updatePaymentError', { orderId }));
  }

  updateTag('orders');

  return { success: true };
};

export const updateDeliveryFee = async (orderId: string, deliveryFee: string | null) => {
  await assertOperational();
  await assertDemoActionLimit();
  const t = await getTranslations('Features.orders.errors');

  let order: Awaited<ReturnType<typeof db.query.orders.findFirst>>;
  try {
    order = await db.query.orders.findFirst({ where: eq(orders.id, orderId) });
  } catch (_error) {
    throw new Error(t('updateStatusError', { orderId }));
  }
  if (!order) throw new Error(t('orderNotFound'));
  if (order.orderType !== ORDER_TYPE.DELIVERY) throw new Error(t('invalidDeliveryFee'));
  if (order.status === ORDER_STATUS.COMPLETED || order.status === ORDER_STATUS.CANCELLED) {
    throw new Error(t('deliveryFeeLocked'));
  }

  const trimmed = deliveryFee?.trim() ?? '';
  if (trimmed && !isValidDeliveryFee(trimmed)) {
    throw new Error(t('invalidDeliveryFee'));
  }
  const fee = trimmed || null;
  if (fee === null && order.status === ORDER_STATUS.READY) {
    throw new Error(t('deliveryFeeRequired'));
  }
  const total = calculateOrderTotal(order.subtotal, fee);
  try {
    const updated = await db
      .update(orders)
      .set({ deliveryFee: fee, total, updatedAt: new Date() })
      .where(
        and(
          eq(orders.id, orderId),
          eq(orders.orderType, ORDER_TYPE.DELIVERY),
          notInArray(orders.status, [ORDER_STATUS.COMPLETED, ORDER_STATUS.CANCELLED]),
          fee === null ? ne(orders.status, ORDER_STATUS.READY) : undefined
        )
      )
      .returning({ id: orders.id });
    if (updated.length === 0) throw new Error(t('deliveryFeeLocked'));
  } catch (error) {
    if (error instanceof Error && error.message === t('deliveryFeeLocked')) throw error;
    throw new Error(t('updateStatusError', { orderId }));
  }
  updateTag('orders');
  return { success: true, deliveryFee: fee, total };
};

export async function findAllWithPages(
  date?: Date,
  limit: number = 10,
  offset: number = 0
): Promise<{ orders: DashboardOrderView[]; total: number }> {
  await assertOperational();
  const t = await getTranslations('Features.orders.errors');
  try {
    return await cachedFindAllWithPages(date, limit, offset);
  } catch (_error) {
    throw new Error(t('noOrders'));
  }
}

const cachedFindAllWithPages = cache(
  async (date?: Date, limit: number = 10, offset: number = 0) => {
    const dayWindow = date ? businessDayWindow(date) : undefined;
    const where = dayWindow
      ? and(gte(orders.createdAt, dayWindow.start), lt(orders.createdAt, dayWindow.end))
      : undefined;

    const [allOrders, totalCount] = await Promise.all([
      queryOrders({ where, limit, offset }),
      db.select({ count: count() }).from(orders).where(where),
    ]);

    return { orders: allOrders.map(mapOrder), total: totalCount[0].count };
  },
  ['orders-findAllWithPages'],
  { tags: ['orders'] }
);

export const revalidateOrders = async () => updateTag('orders');
