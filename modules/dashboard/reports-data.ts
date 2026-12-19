'use client';

import type { UseQueryResult } from '@tanstack/react-query';
import type {
  DashboardChartsPayload,
  ForecastData,
  ReportsSummary,
  RevenuePoint,
  StatusDatum,
} from '@/modules/dashboard/chart-types';

import { useQuery } from '@tanstack/react-query';

import { requestJson } from '@/modules/core/lib/api-client';
import { parseDashboardChartsPayload } from '@/modules/dashboard/client-contracts';
import { FORECAST_REPORT_PERIOD, type ReportPeriod } from '@/modules/dashboard/reports-period';

export type {
  DashboardChartsPayload,
  ForecastData,
  ReportsSummary,
  RevenuePoint,
  StatusDatum,
} from '@/modules/dashboard/chart-types';
export {
  DEFAULT_REPORT_PERIOD,
  FORECAST_REPORT_PERIOD,
  REPORT_PERIODS,
  parseReportPeriod,
} from '@/modules/dashboard/reports-period';
export type { ReportPeriod } from '@/modules/dashboard/reports-period';

export const reportsChartKey = (period: ReportPeriod) => ['dashboard', 'charts', period] as const;

const REPORTS_STALE_TIME = 10 * 60 * 1000; // 10 minutes for charts

function useReportsChartsQuery(period: ReportPeriod) {
  return useQuery<DashboardChartsPayload>({
    queryKey: reportsChartKey(period),
    queryFn: ({ signal }) =>
      requestJson<DashboardChartsPayload>(`/api/dashboard/charts?period=${period}`, {
        signal,
        parse: parseDashboardChartsPayload,
        // Internal error message; chart components render their own localized t('loadFailed').
        fallbackErrorMessage: 'Failed to fetch dashboard charts',
      }),
    staleTime: REPORTS_STALE_TIME,
  });
}

interface ReportsQuerySlices {
  isPending: boolean;
  error: Error | null;
  retry: () => void;
}

function querySliceState(query: UseQueryResult<DashboardChartsPayload>): ReportsQuerySlices {
  return {
    isPending: query.isPending,
    error: query.error,
    retry: () => {
      void query.refetch();
    },
  };
}

export interface ReportsDataSlices extends ReportsQuerySlices {
  summary: ReportsSummary | undefined;
  revenueData: RevenuePoint[];
  statusData: StatusDatum[];
}

export function useReportsData(period: ReportPeriod): ReportsDataSlices {
  const query = useReportsChartsQuery(period);
  return {
    ...querySliceState(query),
    summary: query.data?.summary,
    revenueData: query.data?.revenueData ?? [],
    statusData: query.data?.statusData ?? [],
  };
}

export interface ReportsForecastSlices extends ReportsQuerySlices {
  forecast: ForecastData | undefined;
}

export function useReportsForecast(): ReportsForecastSlices {
  const query = useReportsChartsQuery(FORECAST_REPORT_PERIOD);
  return {
    ...querySliceState(query),
    forecast: query.data?.forecast,
  };
}
