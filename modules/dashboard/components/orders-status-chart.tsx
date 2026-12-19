'use client';

import type { StatusDatum } from '@/modules/dashboard/chart-types';
import type { ReportPeriod } from '@/modules/dashboard/reports-period';

import { useTranslations } from 'next-intl';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip, Legend } from 'recharts';

import { ChartSkeleton } from '@/modules/core/ui/skeleton-components/charts';
import { useDashboardCharts } from '@/modules/core/hooks/use-dashboard-charts';
import { isValidStatus } from '@/modules/orders/helpers';
import {
  CHART_PLOT_HEIGHT,
  CHART_TOOLTIP_CONTENT_STYLE,
  CHART_TOOLTIP_ITEM_STYLE,
  CHART_TOOLTIP_LABEL_STYLE,
  ChartEmpty,
  ChartError,
} from '@/modules/dashboard/components/chart-primitives';

const CHART_COLORS = [
  'hsl(var(--chart-1))',
  'hsl(var(--chart-2))',
  'hsl(var(--chart-3))',
  'hsl(var(--chart-4))',
  'hsl(var(--chart-5))',
];

interface OrdersStatusChartProps {
  period: ReportPeriod;
}

export function OrdersStatusChart({ period }: OrdersStatusChartProps) {
  const t = useTranslations('Features.dashboard.reports.statusChart');
  const tReports = useTranslations('Features.dashboard.reports');
  const tStatus = useTranslations('Features.dashboard.table.row.status');
  const { data, isPending, isError, refetch } = useDashboardCharts(period);
  const statusData: StatusDatum[] = data?.data.statusData ?? [];
  const chartData = statusData.map((item) => {
    const label =
      isValidStatus(item.status) && tStatus.has(item.status) ? tStatus(item.status) : item.status;
    return { name: label, value: item.count };
  });

  if (isPending) return <ChartSkeleton />;

  if (isError) {
    return (
      <ChartError
        message={t('loadFailed')}
        retryLabel={tReports('retry')}
        onRetry={() => void refetch()}
      />
    );
  }

  if (chartData.length === 0) {
    return <ChartEmpty message={t('empty')} />;
  }

  const total = chartData.reduce((sum, item) => sum + item.value, 0);

  return (
    <figure
      aria-label={t('title')}
      className="space-y-4"
    >
      <ResponsiveContainer
        width="100%"
        height={CHART_PLOT_HEIGHT}
      >
        <PieChart accessibilityLayer>
          <Pie
            data={chartData}
            cx="50%"
            cy="50%"
            outerRadius={80}
            fill="hsl(var(--chart-1))"
            stroke="hsl(var(--card))"
            dataKey="value"
            isAnimationActive={false}
          >
            {chartData.map((_, index) => (
              <Cell
                key={`cell-${index}`}
                fill={CHART_COLORS[index % CHART_COLORS.length]}
              />
            ))}
          </Pie>
          <Tooltip
            contentStyle={CHART_TOOLTIP_CONTENT_STYLE}
            labelStyle={CHART_TOOLTIP_LABEL_STYLE}
            itemStyle={CHART_TOOLTIP_ITEM_STYLE}
          />
          <Legend
            labelStyle={{ color: 'hsl(var(--foreground))', fontSize: 12 }}
            formatter={(value) => {
              const item = chartData.find((entry) => entry.name === value);
              const share = item && total > 0 ? Math.round((item.value / total) * 100) : 0;
              return `${value} ${share}%`;
            }}
          />
        </PieChart>
      </ResponsiveContainer>
      <table className="sr-only">
        <caption>{t('title')}</caption>
        <thead>
          <tr>
            <th scope="col">{t('status')}</th>
            <th scope="col">{tReports('revenueChart.perOrder')}</th>
            <th scope="col">{tReports('revenueChart.share')}</th>
          </tr>
        </thead>
        <tbody>
          {chartData.map((item) => (
            <tr key={item.name}>
              <th scope="row">{item.name}</th>
              <td>{item.value}</td>
              <td>{total > 0 ? Math.round((item.value / total) * 100) : 0}%</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}
