'use client';

import type { ReportPeriod } from '@/modules/dashboard/reports-period';

import { useTranslations } from 'next-intl';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip, Legend } from 'recharts';

import { Button } from '@/modules/core/ui/button';
import { ChartSkeleton } from '@/modules/core/ui/skeleton-components';
import { useDashboardCharts } from '@/modules/core/hooks/use-dashboard-charts';

interface StatusData {
  status: string;
  count: number;
}

const CHART_COLORS = [
  'hsl(var(--chart-1))',
  'hsl(var(--chart-2))',
  'hsl(var(--chart-3))',
  'hsl(var(--chart-4))',
  'hsl(var(--chart-5))',
];

const TOOLTIP_CONTENT_STYLE = {
  backgroundColor: 'hsl(var(--card))',
  border: '1px solid hsl(var(--border))',
  borderRadius: 'var(--radius)',
  color: 'hsl(var(--card-foreground))',
};

const TOOLTIP_LABEL_STYLE = { color: 'hsl(var(--card-foreground))' };
const TOOLTIP_ITEM_STYLE = { color: 'hsl(var(--card-foreground))' };

interface OrdersStatusChartProps {
  period: ReportPeriod;
}

export function OrdersStatusChart({ period }: OrdersStatusChartProps) {
  const t = useTranslations('Features.dashboard.reports.statusChart');
  const tReports = useTranslations('Features.dashboard.reports');
  const tStatus = useTranslations('Features.dashboard.table.row.status');
  const { data, isPending, isError, refetch } = useDashboardCharts(period);
  const statusData = (data?.data as { statusData?: StatusData[] } | undefined)?.statusData ?? [];
  const chartData = statusData.map((item) => {
    const label = tStatus.has(item.status as never) ? tStatus(item.status as never) : item.status;
    return { name: label, value: item.count };
  });

  if (isPending) return <ChartSkeleton />;

  if (isError) {
    return (
      <div
        role="alert"
        className="flex h-[350px] flex-col items-center justify-center gap-3 rounded-lg border border-dashed text-sm text-muted-foreground"
      >
        <p>{t('loadFailed')}</p>
        <Button
          variant="outline"
          size="sm"
          onClick={() => void refetch()}
        >
          {tReports('retry')}
        </Button>
      </div>
    );
  }

  if (chartData.length === 0) {
    return (
      <div className="flex h-[350px] items-center justify-center rounded-lg border border-dashed text-sm text-muted-foreground">
        {t('empty')}
      </div>
    );
  }

  const total = chartData.reduce((sum, item) => sum + item.value, 0);

  return (
    <figure
      aria-label={t('title')}
      className="space-y-4"
    >
      <ResponsiveContainer
        width="100%"
        height={350}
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
            contentStyle={TOOLTIP_CONTENT_STYLE}
            labelStyle={TOOLTIP_LABEL_STYLE}
            itemStyle={TOOLTIP_ITEM_STYLE}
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
