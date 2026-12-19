import type { DashboardChartsPayload } from '@/modules/dashboard/chart-types';

import { and, gte, lt, ne, sql } from 'drizzle-orm';

import { db } from '@/db/drizzle';
import { orders } from '@/db/schema';
import { authorizeRole, routeError } from '@/lib/api-route';
import { getNow } from '@/lib/clock';
import { getBusinessTimeZone, toBusinessDateKey } from '@/lib/dates';
import { apiSuccess } from '@/lib/api-response';
import {
  buildForecastWindow,
  buildRevenueForecast,
  FORECAST_WINDOW_MS,
} from '@/modules/dashboard/forecast';
import { parseReportPeriod } from '@/modules/dashboard/reports-period';
import { ORDER_STATUS } from '@/modules/orders/types';

export async function GET(request: Request) {
  try {
    // Admin-only analytics (Reports page). Revenue and status breakdowns are
    // never exposed to staff-only sessions.
    const auth = await authorizeRole('admin');
    if (!auth.ok) return auth.response;

    const { searchParams } = new URL(request.url);
    // Coerce unknown values to the default so the echoed period always
    // matches the data range actually computed below.
    const period = parseReportPeriod(searchParams.get('period'));

    // Calculate date range based on period
    const now = getNow();
    let startDate: Date;

    switch (period) {
      case '1w':
        startDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
        break;
      case '2w':
        startDate = new Date(now.getTime() - 14 * 24 * 60 * 60 * 1000);
        break;
      case '30d':
        startDate = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
        break;
      case '6m':
        startDate = new Date(now.getTime() - 180 * 24 * 60 * 60 * 1000);
        break;
      case '1y':
        startDate = new Date(now.getTime() - 365 * 24 * 60 * 60 * 1000);
        break;
      case 'all':
        startDate = new Date(2020, 0, 1); // Far past date for all time
        break;
      default:
        startDate = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    }

    // Day buckets in the business timezone (DB sessions run UTC, which
    // would push late-evening orders into the next day). Columns are
    // naive timestamps holding UTC walls, so declare them UTC first, then
    // convert — a single AT TIME ZONE would read the wall as business-local
    // and bucket the wrong way. The zone travels as a bound parameter,
    // never interpolated.
    const timeZone = getBusinessTimeZone();
    const businessDay = sql<string>`DATE(${orders.createdAt} AT TIME ZONE 'UTC' AT TIME ZONE ${timeZone})`;

    // Get revenue data grouped by date. GROUP BY/ORDER BY use the select-list
    // ordinal: repeating the expression would bind the timezone as a different
    // placeholder than the SELECT one, and Postgres treats them as two
    // expressions ("column must appear in the GROUP BY clause"). Cancelled
    // orders never count as revenue.
    const revenueQuery = db
      .select({
        date: businessDay,
        revenue: sql<number>`SUM(${orders.total})`,
        orderCount: sql<number>`COUNT(*)`,
      })
      .from(orders)
      .where(and(gte(orders.createdAt, startDate), ne(orders.status, ORDER_STATUS.CANCELLED)))
      .groupBy(sql`1`)
      .orderBy(sql`1`);

    // Get order status breakdown
    const statusQuery = db
      .select({
        status: orders.status,
        count: sql<number>`COUNT(*)`,
      })
      .from(orders)
      .where(gte(orders.createdAt, startDate))
      .groupBy(orders.status);

    // Forecast baseline: compare the last 30 days with the previous 30 days.
    const windowMs = FORECAST_WINDOW_MS;
    const currentStart = new Date(now.getTime() - windowMs);
    const previousStart = new Date(currentStart.getTime() - windowMs);
    const forecastQuery = db
      .select({
        current: sql<string>`COALESCE(SUM(CASE WHEN ${orders.createdAt} >= ${currentStart} THEN ${orders.total} ELSE 0 END), 0)`,
        previous: sql<string>`COALESCE(SUM(CASE WHEN ${orders.createdAt} < ${currentStart} THEN ${orders.total} ELSE 0 END), 0)`,
      })
      .from(orders)
      .where(and(gte(orders.createdAt, previousStart), ne(orders.status, ORDER_STATUS.CANCELLED)));

    const rangeMs = now.getTime() - startDate.getTime();
    const summaryPreviousStart = new Date(startDate.getTime() - rangeMs);
    const previousQuery =
      period !== 'all'
        ? db
            .select({ total: sql<string>`COALESCE(SUM(${orders.total}), 0)` })
            .from(orders)
            .where(
              and(
                gte(orders.createdAt, summaryPreviousStart),
                lt(orders.createdAt, startDate),
                ne(orders.status, ORDER_STATUS.CANCELLED)
              )
            )
        : null;

    // Coverage for the selected range: earliest non-cancelled revenue day
    // across all orders so a shorter data history can be called out.
    const coverageQuery = db
      .select({ earliest: sql<string | null>`MIN(CAST(${businessDay} AS TEXT))` })
      .from(orders)
      .where(ne(orders.status, ORDER_STATUS.CANCELLED));

    const [revenueData, statusData, [forecastRow], previousRows, [coverageRow]] = await Promise.all(
      [revenueQuery, statusQuery, forecastQuery, previousQuery, coverageQuery]
    );

    const forecast = {
      ...buildRevenueForecast(
        Number(forecastRow?.current ?? 0),
        Number(forecastRow?.previous ?? 0)
      ),
      window: buildForecastWindow(now),
    };

    // Format data for charts
    const chartData = revenueData.map((item) => ({
      date: item.date,
      revenue: Number(item.revenue),
      orders: Number(item.orderCount),
    }));

    // Stable workflow order (pending → preparing → ready → completed →
    // cancelled) with zero buckets omitted; SQL GROUP BY order is unspecified.
    const statusOrder = Object.values(ORDER_STATUS);
    const statusRank = (status: string) => {
      const index = statusOrder.indexOf(status as (typeof statusOrder)[number]);
      return index === -1 ? statusOrder.length : index;
    };
    const statusChartData = statusData
      .map((item) => ({
        status: item.status,
        count: Number(item.count),
      }))
      .filter((item) => item.count > 0)
      .sort(
        (a, b) => statusRank(a.status) - statusRank(b.status) || a.status.localeCompare(b.status)
      );

    const totalRevenue =
      Math.round(chartData.reduce((sum, item) => sum + item.revenue, 0) * 100) / 100;
    const orderCount = statusChartData.reduce((sum, item) => sum + item.count, 0);
    let previousRevenue: number | null = null;
    if (period !== 'all') {
      const [previousRow] = previousRows ?? [];
      previousRevenue = Number(previousRow?.total ?? 0);
    }
    const revenueChange =
      previousRevenue !== null && previousRevenue > 0
        ? (totalRevenue - previousRevenue) / previousRevenue
        : null;
    const dataAvailableFrom =
      typeof coverageRow?.earliest === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(coverageRow.earliest)
        ? coverageRow.earliest
        : null;
    const rangeStart = period === 'all' ? dataAvailableFrom : toBusinessDateKey(startDate);
    const summary = {
      totalRevenue,
      orderCount,
      previousRevenue,
      revenueChange,
      rangeStart,
      rangeEnd: toBusinessDateKey(now),
      dataAvailableFrom,
    };

    const payload: DashboardChartsPayload = {
      revenueData: chartData,
      statusData: statusChartData,
      forecast,
      summary,
      period,
    };
    return apiSuccess(payload);
  } catch (error) {
    return routeError(error, {
      scope: 'dashboard',
      logMessage: 'Chart data query failed',
      fallbackMessage: 'Failed to fetch chart data',
      status: 503,
      mapZod: false,
    });
  }
}
