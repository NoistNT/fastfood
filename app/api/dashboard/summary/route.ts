import { and, count, desc, gte, lt, ne } from 'drizzle-orm';

import { db } from '@/db/drizzle';
import { orders } from '@/db/schema';
import { requireOperationalRole } from '@/lib/auth/guards';
import { apiSuccess, apiError, ERROR_CODES } from '@/lib/api-response';
import { businessDayWindow } from '@/lib/dates';
import { ORDER_STATUS } from '@/modules/orders/types';

export async function GET() {
  try {
    // Operational snapshot for the dashboard home; admin-only revenue and
    // analytics live behind /api/dashboard/charts (Reports).
    const guard = await requireOperationalRole();
    if (!guard.ok) {
      return apiError(
        guard.reason === 'forbidden' ? ERROR_CODES.FORBIDDEN : ERROR_CODES.UNAUTHORIZED,
        guard.reason === 'forbidden' ? 'Forbidden' : 'Authentication required',
        { status: guard.reason === 'forbidden' ? 403 : 401 }
      );
    }

    const today = businessDayWindow(new Date());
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

    // Get recent orders for the dashboard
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

    // Convert total to number for each order
    const recentOrders = recentOrdersData.map((order) => ({
      ...order,
      total: Number(order.total),
    }));

    return apiSuccess({
      ordersToday: Number(todayStats?.ordersToday) || 0,
      pending: countStatus(ORDER_STATUS.PENDING),
      preparing: countStatus(ORDER_STATUS.PREPARING),
      ready: countStatus(ORDER_STATUS.READY),
      recentOrders,
    });
  } catch (error) {
    console.error('Dashboard summary error:', error);
    return apiError(ERROR_CODES.INTERNAL_ERROR, 'Failed to fetch dashboard data', { status: 500 });
  }
}
