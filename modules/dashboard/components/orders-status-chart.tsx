'use client';

import type { PieLabelRenderProps } from 'recharts';

import { useTranslations } from 'next-intl';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip, Legend } from 'recharts';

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

function renderPieLabel({ name, percent, x, y, textAnchor }: PieLabelRenderProps) {
  const percentage = percent ? (percent * 100).toFixed(0) : '0';
  return (
    <text
      x={x}
      y={y}
      textAnchor={textAnchor}
      dominantBaseline="central"
      fill="hsl(var(--foreground))"
      fontSize={12}
    >
      {`${String(name ?? '')} ${percentage}%`}
    </text>
  );
}

export function OrdersStatusChart() {
  const t = useTranslations('Features.dashboard.reports.statusChart');
  const tStatus = useTranslations('Features.dashboard.table.row.status');
  const { data, isPending, isError } = useDashboardCharts('30d');
  const statusData = (data?.data as { statusData?: StatusData[] } | undefined)?.statusData ?? [];
  const chartData = statusData.map((item) => {
    const label = tStatus.has(item.status as never) ? tStatus(item.status as never) : item.status;
    return { name: label, value: item.count };
  });

  if (isPending) return <ChartSkeleton />;

  if (isError) return <div className="text-sm text-muted-foreground">{t('loadFailed')}</div>;

  if (chartData.length === 0) {
    return (
      <div className="flex h-[350px] items-center justify-center rounded-lg border border-dashed text-sm text-muted-foreground">
        {t('empty')}
      </div>
    );
  }

  return (
    <ResponsiveContainer
      width="100%"
      height={350}
    >
      <PieChart>
        <Pie
          data={chartData}
          cx="50%"
          cy="50%"
          labelLine={false}
          label={renderPieLabel}
          outerRadius={80}
          fill="hsl(var(--chart-1))"
          stroke="hsl(var(--card))"
          dataKey="value"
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
        <Legend labelStyle={{ color: 'hsl(var(--foreground))', fontSize: 12 }} />
      </PieChart>
    </ResponsiveContainer>
  );
}
