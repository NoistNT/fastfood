import type { DashboardChartsPayload } from '@/modules/dashboard/chart-types';

import { useQuery } from '@tanstack/react-query';

export const dashboardChartKey = (period: string) => ['dashboard', 'charts', period] as const;

export interface DashboardChartsResponse {
  data: DashboardChartsPayload;
}

export function useDashboardCharts(period: string = '30d') {
  return useQuery<DashboardChartsResponse>({
    queryKey: dashboardChartKey(period),
    queryFn: async ({ signal }) => {
      const response = await fetch(`/api/dashboard/charts?period=${period}`, { signal });
      if (!response.ok) {
        throw new Error('Failed to fetch dashboard charts');
      }
      return response.json();
    },
    staleTime: 10 * 60 * 1000, // 10 minutes for charts
  });
}
