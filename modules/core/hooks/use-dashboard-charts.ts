import type {
  DashboardChartsPayload,
  DashboardChartsResponse,
} from '@/modules/dashboard/chart-types';

import { useQuery } from '@tanstack/react-query';

import { requestJson } from '@/modules/core/lib/api-client';
import { parseDashboardChartsPayload } from '@/modules/dashboard/client-contracts';

export const dashboardChartKey = (period: string) => ['dashboard', 'charts', period] as const;

export function useDashboardCharts(period: string = '30d') {
  return useQuery<DashboardChartsResponse>({
    queryKey: dashboardChartKey(period),
    queryFn: async ({ signal }) => {
      const payload = await requestJson<DashboardChartsPayload>(
        `/api/dashboard/charts?period=${period}`,
        {
          signal,
          parse: parseDashboardChartsPayload,
          // Internal error message; chart components render their own localized t('loadFailed').
          fallbackErrorMessage: 'Failed to fetch dashboard charts',
        }
      );
      return { data: payload };
    },
    staleTime: 10 * 60 * 1000, // 10 minutes for charts
  });
}
