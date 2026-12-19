import { and, count, desc, gte, lt, ne } from 'drizzle-orm';

import { db } from '@/db/drizzle';
import { orders } from '@/db/schema';
import { getNow } from '@/lib/clock';
import { businessDayWindow } from '@/lib/dates';
import { ORDER_STATUS } from '@/modules/orders/types';

export interface RecentOrderSummary {
  id: string;
  total: number;
  status: string;
  createdAt: Date;
}

export interface DashboardSummary {
  ordersToday: number;
  pending: number;
  preparing: number;
  ready: number;
  recentOrders: RecentOrderSummary[];
}

/**
 * Operational snapshot for the dashboard home; admin-only revenue and
 * analytics live behind /api/dashboard/charts (Reports).
 */
export async function getDashboardSummary(): Promise<DashboardSummary> {
  const today = businessDayWindow(getNow());
  const [todayStats] = await db
    .select({ ordersToday: count() })
    .from(orders)
    .where(
      and(
        gte(orders.createdAt, today.start),
        lt(orders.createdAt, today.end),
        ne(orders.status, ORDER_STATUS.CANCELLED)
      )
    );

  const statusCounts = await db
    .select({
      status: orders.status,
      count: count(),
    })
    .from(orders)
    .groupBy(orders.status);

  const countStatus = (status: string) =>
    Number(statusCounts.find((row) => row.status === status)?.count ?? 0);

  const recentOrdersData = await db
    .select({
      id: orders.id,
      total: orders.total,
      status: orders.status,
      createdAt: orders.createdAt,
    })
    .from(orders)
    .orderBy(desc(orders.createdAt))
    .limit(5);

  const recentOrders = recentOrdersData.map((order) => ({
    ...order,
    total: Number(order.total),
  }));

  return {
    ordersToday: Number(todayStats?.ordersToday) || 0,
    pending: countStatus(ORDER_STATUS.PENDING),
    preparing: countStatus(ORDER_STATUS.PREPARING),
    ready: countStatus(ORDER_STATUS.READY),
    recentOrders,
  };
}
