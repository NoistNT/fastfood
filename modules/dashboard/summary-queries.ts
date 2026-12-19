import { and, asc, count, desc, gte, inArray, lt, ne, sql } from 'drizzle-orm';

import { db } from '@/db/drizzle';
import { inventory, orders } from '@/db/schema';
import { getNow } from '@/lib/clock';
import { businessDayWindow } from '@/lib/dates';
import { stockNeedsAttentionSql } from '@/modules/dashboard/inventory-queries';
import { ACTIVE_ORDER_STATUSES } from '@/modules/orders/requirements';
import {
  missingDeliveryDriverAttentionSql,
  missingDeliveryFeeAttentionSql,
} from '@/modules/orders/requirements-sql';
import { ORDER_STATUS, type OrderStatus, type OrderType } from '@/modules/orders/types';

export interface RecentOrderSummary {
  id: string;
  total: number;
  status: string;
  createdAt: Date;
  contactName: string;
  orderType: OrderType;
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
  /** Non-cancelled orders placed today (matches the queue definition). */
  ordersToday: number;
  pending: number;
  preparing: number;
  ready: number;
  completedToday: number;
  cancelledToday: number;
  activeQueueTotal: number;
  activeQueue: ActiveQueueOrder[];
  needsAttention: DashboardAttention;
  recentOrders: RecentOrderSummary[];
}

/**
 * Operational snapshot for the dashboard home; admin-only revenue and
 * analytics live behind /api/dashboard/charts (Reports).
 */
export async function getDashboardSummary(): Promise<DashboardSummary> {
  const today = businessDayWindow(getNow());
  const todayWindowFilter = and(
    gte(orders.createdAt, today.start),
    lt(orders.createdAt, today.end)
  );
  const todayFilter = and(todayWindowFilter, ne(orders.status, ORDER_STATUS.CANCELLED));

  const todayQuery = db.select({ ordersToday: count() }).from(orders).where(todayFilter);

  // Status counts cover the whole business day, including cancelled orders,
  // so the overview can reconcile today's non-cancelled total with the board.
  const statusQuery = db
    .select({
      status: orders.status,
      count: count(),
    })
    .from(orders)
    .where(todayWindowFilter)
    .groupBy(orders.status);

  const activeQueueQuery = db
    .select({
      id: orders.id,
      status: orders.status,
      createdAt: orders.createdAt,
      contactName: orders.contactName,
    })
    .from(orders)
    .where(and(todayFilter, inArray(orders.status, [...ACTIVE_ORDER_STATUSES])))
    .orderBy(asc(orders.createdAt))
    .limit(4);

  const attentionQuery = db
    .select({
      missingFee: sql<number>`count(*) FILTER (WHERE ${missingDeliveryFeeAttentionSql()})`,
      unassignedDriver: sql<number>`count(*) FILTER (WHERE ${missingDeliveryDriverAttentionSql()})`,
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
      contactName: orders.contactName,
      orderType: orders.orderType,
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

  const pending = countStatus(ORDER_STATUS.PENDING);
  const preparing = countStatus(ORDER_STATUS.PREPARING);
  const ready = countStatus(ORDER_STATUS.READY);

  return {
    ordersToday: Number(todayStats?.ordersToday) || 0,
    pending,
    preparing,
    ready,
    completedToday: countStatus(ORDER_STATUS.COMPLETED),
    cancelledToday: countStatus(ORDER_STATUS.CANCELLED),
    activeQueueTotal: pending + preparing + ready,
    activeQueue,
    needsAttention: {
      missingFee: Number(attentionRow?.missingFee ?? 0),
      unassignedDriver: Number(attentionRow?.unassignedDriver ?? 0),
      lowStock: Number(lowStockRow?.count ?? 0),
    },
    recentOrders,
  };
}
