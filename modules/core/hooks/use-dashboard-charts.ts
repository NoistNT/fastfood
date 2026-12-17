import { useQuery } from '@tanstack/react-query';

export const dashboardChartKey = (period: string) => ['dashboard', 'charts', period] as const;

export function useDashboardCharts(period: string = '30d') {
  return useQuery({
    queryKey: dashboardChartKey(period),
    queryFn: async () => {
      const response = await fetch(`/api/dashboard/charts?period=${period}`);
      if (!response.ok) {
        throw new Error('Failed to fetch dashboard charts');
      }
      return response.json();
    },
    staleTime: 10 * 60 * 1000, // 10 minutes for charts
  });
}
