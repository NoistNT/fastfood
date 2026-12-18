'use server';

import { and, count, desc, eq, gte, isNull, lt, type SQL } from 'drizzle-orm';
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
import { requireDeliveryRole, requireOperationalRole } from '@/lib/auth/guards';
import { assertDemoActionLimit } from '@/lib/demo-guard';
import { canTransition, isValidStatus } from '@/modules/orders/helpers';
import { orderWith } from '@/modules/orders/order-query';
import { mapOrder } from '@/modules/orders/mappers';
import { calculateOrderTotal } from '@/modules/orders/pricing';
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
    if (newStatus === ORDER_STATUS.COMPLETED && !order.deliveredById) {
      throw new Error(t('deliveryDriverRequired'));
    }
  }

  try {
    await db.batch([
      db.insert(orderStatusHistory).values({
        orderId,
        status: newStatus,
        changedById: user.id,
      }),
      db
        .update(orders)
        .set({ status: newStatus, updatedAt: new Date() })
        .where(eq(orders.id, orderId)),
    ]);
  } catch (_error) {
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

  if (driverId) {
    const [driver] = await db
      .select({ id: users.id })
      .from(users)
      .innerJoin(userRoles, eq(users.id, userRoles.userId))
      .innerJoin(roles, eq(userRoles.roleId, roles.id))
      .where(and(eq(users.id, driverId), isNull(users.deletedAt), eq(roles.name, 'delivery')))
      .limit(1);
    if (!driver) throw new Error(t('deliveryDriverInvalid'));
  }

  try {
    await db
      .update(orders)
      .set({ deliveredById: driverId, updatedAt: new Date() })
      .where(eq(orders.id, orderId));
  } catch (_error) {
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

  const order = await db.query.orders.findFirst({ where: eq(orders.id, orderId) });
  if (!order) throw new Error(t('orderNotFound'));
  if (order.deliveredById !== guard.user.id) throw new Error(t('notAssignedToDriver'));
  if (order.orderType !== ORDER_TYPE.DELIVERY) throw new Error(t('assignmentNotDelivery'));
  if (order.deliveryFee === null) throw new Error(t('deliveryFeeRequired'));
  if (!canTransition(order.status, ORDER_STATUS.COMPLETED)) {
    throw new Error(t('invalidTransition'));
  }

  try {
    await db.batch([
      db.insert(orderStatusHistory).values({
        orderId,
        status: ORDER_STATUS.COMPLETED,
        changedById: guard.user.id,
      }),
      db
        .update(orders)
        .set({ status: ORDER_STATUS.COMPLETED, updatedAt: new Date() })
        .where(eq(orders.id, orderId)),
    ]);
  } catch (_error) {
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
    const [updated] = await db.batch([
      db
        .update(orders)
        .set({ paymentStatus, updatedAt: new Date() })
        .where(eq(orders.id, orderId))
        .returning({ id: orders.id }),
      db.insert(orderPaymentHistory).values({
        orderId,
        paymentStatus,
        changedById: user.id,
      }),
    ]);
    if (updated.length === 0) throw new Error(t('orderNotFound'));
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
  if (trimmed && !/^\d+(\.\d{1,2})?$/.test(trimmed)) {
    throw new Error(t('invalidDeliveryFee'));
  }
  const fee = trimmed || null;
  const total = calculateOrderTotal(order.subtotal, fee);
  try {
    await db
      .update(orders)
      .set({ deliveryFee: fee, total, updatedAt: new Date() })
      .where(eq(orders.id, orderId));
  } catch (_error) {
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
