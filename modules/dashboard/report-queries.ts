import type { DashboardChartsPayload } from '@/modules/dashboard/chart-types';
import type { ReportPeriod } from '@/modules/dashboard/reports-period';

import { and, gte, lt, ne, sql } from 'drizzle-orm';

import { db } from '@/db/drizzle';
import { orders } from '@/db/schema';
import { getNow } from '@/lib/clock';
import { getBusinessTimeZone, toBusinessDateKey } from '@/lib/dates';
import {
  buildForecastWindow,
  buildRevenueForecast,
  forecastWindowInstants,
} from '@/modules/dashboard/forecast';
import { normalizeStatusData } from '@/modules/dashboard/status-data';
import { ORDER_STATUS } from '@/modules/orders/types';

const DAY_MS = 24 * 60 * 60 * 1000;

const PERIOD_DAYS: Record<Exclude<ReportPeriod, 'all'>, number> = {
  '1w': 7,
  '2w': 14,
  '30d': 30,
  '6m': 180,
  '1y': 365,
};

/**
 * Selected report period start instant: rolling windows are exact 24h
 * multiples from `now`, while all-time starts at local 2020-01-01.
 */
function reportPeriodStart(period: ReportPeriod, now: Date): Date {
  return period === 'all'
    ? new Date(2020, 0, 1)
    : new Date(now.getTime() - PERIOD_DAYS[period] * DAY_MS);
}

/**
 * Admin report read model: owns the period ranges, parallel chart queries,
 * fixed 30-day forecast window, status normalization, and payload shaping for
 * `GET /api/dashboard/charts`.
 */
export async function getDashboardCharts(period: ReportPeriod): Promise<DashboardChartsPayload> {
  const now = getNow();
  const startDate = reportPeriodStart(period, now);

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

  // Forecast baseline: three adjacent 30-calendar-day business windows.
  const { previousStart, currentStart, currentEndExclusive } = forecastWindowInstants(now);
  const forecastQuery = db
    .select({
      current: sql<string>`COALESCE(SUM(CASE WHEN ${orders.createdAt} >= ${currentStart} AND ${orders.createdAt} < ${currentEndExclusive} THEN ${orders.total} ELSE 0 END), 0)`,
      previous: sql<string>`COALESCE(SUM(CASE WHEN ${orders.createdAt} >= ${previousStart} AND ${orders.createdAt} < ${currentStart} THEN ${orders.total} ELSE 0 END), 0)`,
    })
    .from(orders)
    .where(
      and(
        gte(orders.createdAt, previousStart),
        lt(orders.createdAt, currentEndExclusive),
        ne(orders.status, ORDER_STATUS.CANCELLED)
      )
    );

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

  const [revenueData, statusData, [forecastRow], previousRows, [coverageRow]] = await Promise.all([
    revenueQuery,
    statusQuery,
    forecastQuery,
    previousQuery,
    coverageQuery,
  ]);

  const forecast = {
    ...buildRevenueForecast(Number(forecastRow?.current ?? 0), Number(forecastRow?.previous ?? 0)),
    window: buildForecastWindow(now),
  };

  // Format data for charts
  const chartData = revenueData.map((item) => ({
    date: item.date,
    revenue: Number(item.revenue),
    orders: Number(item.orderCount),
  }));

  // Stable workflow order with zero buckets omitted; SQL GROUP BY order is
  // unspecified. Shared normalizer keeps API order aligned with the chart.
  const statusChartData = normalizeStatusData(
    statusData.map((item) => ({
      status: item.status,
      count: Number(item.count),
    }))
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

  return {
    revenueData: chartData,
    statusData: statusChartData,
    forecast,
    summary,
    period,
  };
}
