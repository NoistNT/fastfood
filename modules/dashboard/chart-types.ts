import type { ForecastWindow, RevenueForecastData } from '@/modules/dashboard/forecast';
import type { ReportPeriod } from '@/modules/dashboard/reports-period';

export interface RevenuePoint {
  date: string;
  revenue: number;
  orders: number;
}

export interface StatusDatum {
  status: string;
  count: number;
}

export interface ReportsSummary {
  totalRevenue: number;
  orderCount: number;
  previousRevenue: number | null;
  revenueChange: number | null;
  /** Selected period start key (YYYY-MM-DD); all-time starts at available data. */
  rangeStart: string | null;
  /** Selected period end key (YYYY-MM-DD). */
  rangeEnd: string;
  /** Earliest non-cancelled order date key; null when there is no data. */
  dataAvailableFrom: string | null;
}

export type ForecastData = RevenueForecastData & { window: ForecastWindow };

/** Response body `data` for `GET /api/dashboard/charts`. */
export interface DashboardChartsPayload {
  revenueData: RevenuePoint[];
  statusData: StatusDatum[];
  forecast: ForecastData;
  summary: ReportsSummary;
  period: ReportPeriod;
}
