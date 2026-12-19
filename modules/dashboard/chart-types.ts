import type { RevenueForecastData } from '@/modules/dashboard/forecast';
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
}

export type ForecastData = RevenueForecastData;

/** Response body `data` for `GET /api/dashboard/charts`. */
export interface DashboardChartsPayload {
  revenueData: RevenuePoint[];
  statusData: StatusDatum[];
  forecast: ForecastData;
  summary: ReportsSummary;
  period: ReportPeriod;
}

/** React Query `data` shape: the API envelope wrapping the chart payload. */
export interface DashboardChartsResponse {
  data: DashboardChartsPayload;
}
