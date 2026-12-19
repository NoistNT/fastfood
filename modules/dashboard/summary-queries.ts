import { and, asc, count, desc, gte, inArray, lt, ne, sql } from 'drizzle-orm';

import { db } from '@/db/drizzle';
import { inventory, orders } from '@/db/schema';
import { getNow } from '@/lib/clock';
import { businessDayWindow } from '@/lib/dates';
import { stockNeedsAttentionSql } from '@/modules/dashboard/inventory-queries';
import { ORDER_STATUS, type OrderStatus } from '@/modules/orders/types';

export interface RecentOrderSummary {
  id: string;
  total: number;
  status: string;
  createdAt: Date;
}

export interface ActiveQueueOrder {
  id: string;
  status: OrderStatus;
  createdAt: Date;
  contactName: string;
}

export interface DashboardAttention {
  missingFee: number;
  unassignedDriver: number;
  lowStock: number;
}

export interface DashboardSummary {
  ordersToday: number;
  pending: number;
  preparing: number;
  ready: number;
  activeQueue: ActiveQueueOrder[];
  needsAttention: DashboardAttention;
  recentOrders: RecentOrderSummary[];
}

const ACTIVE_STATUSES = [ORDER_STATUS.PENDING, ORDER_STATUS.PREPARING, ORDER_STATUS.READY] as const;
const ACTIVE_STATUS_SQL = sql.join(
  ACTIVE_STATUSES.map((status) => sql.raw(`'${status}'`)),
  sql`, `
);

/**
 * Operational snapshot for the dashboard home; admin-only revenue and
 * analytics live behind /api/dashboard/charts (Reports).
 */
export async function getDashboardSummary(): Promise<DashboardSummary> {
  const today = businessDayWindow(getNow());
  const todayFilter = and(
    gte(orders.createdAt, today.start),
    lt(orders.createdAt, today.end),
    ne(orders.status, ORDER_STATUS.CANCELLED)
  );

  const todayQuery = db.select({ ordersToday: count() }).from(orders).where(todayFilter);

  const statusQuery = db
    .select({
      status: orders.status,
      count: count(),
    })
    .from(orders)
    .where(todayFilter)
    .groupBy(orders.status);

  const activeQueueQuery = db
    .select({
      id: orders.id,
      status: orders.status,
      createdAt: orders.createdAt,
      contactName: orders.contactName,
    })
    .from(orders)
    .where(and(todayFilter, inArray(orders.status, [...ACTIVE_STATUSES])))
    .orderBy(asc(orders.createdAt))
    .limit(4);

  const attentionQuery = db
    .select({
      missingFee: sql<number>`count(*) FILTER (WHERE ${orders.orderType} = 'delivery' AND ${orders.status} IN (${ACTIVE_STATUS_SQL}) AND ${orders.deliveryFee} IS NULL)`,
      unassignedDriver: sql<number>`count(*) FILTER (WHERE ${orders.orderType} = 'delivery' AND ${orders.status} IN (${ACTIVE_STATUS_SQL}) AND ${orders.deliveredById} IS NULL)`,
    })
    .from(orders)
    .where(todayFilter);

  const lowStockQuery = db
    .select({ count: count() })
    .from(inventory)
    .where(stockNeedsAttentionSql());

  const recentOrdersQuery = db
    .select({
      id: orders.id,
      total: orders.total,
      status: orders.status,
      createdAt: orders.createdAt,
    })
    .from(orders)
    .orderBy(desc(orders.createdAt))
    .limit(5);

  const [[todayStats], statusCounts, activeQueue, [attentionRow], [lowStockRow], recentOrdersData] =
    await Promise.all([
      todayQuery,
      statusQuery,
      activeQueueQuery,
      attentionQuery,
      lowStockQuery,
      recentOrdersQuery,
    ]);

  const countStatus = (status: string) =>
    Number(statusCounts.find((row) => row.status === status)?.count ?? 0);

  const recentOrders = recentOrdersData.map((order) => ({
    ...order,
    total: Number(order.total),
  }));

  return {
    ordersToday: Number(todayStats?.ordersToday) || 0,
    pending: countStatus(ORDER_STATUS.PENDING),
    preparing: countStatus(ORDER_STATUS.PREPARING),
    ready: countStatus(ORDER_STATUS.READY),
    activeQueue,
    needsAttention: {
      missingFee: Number(attentionRow?.missingFee ?? 0),
      unassignedDriver: Number(attentionRow?.unassignedDriver ?? 0),
      lowStock: Number(lowStockRow?.count ?? 0),
    },
    recentOrders,
  };
}
