'use client';

import { useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';

import { Button } from '@/modules/core/ui/button';
import { ChartSkeleton } from '@/modules/core/ui/skeleton-components';
import { formatDate } from '@/lib/dates';
import { formatMoney } from '@/lib/money';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/modules/core/ui/dropdown-menu';
import { useDashboardCharts } from '@/modules/core/hooks/use-dashboard-charts';

interface ChartData {
  date: string;
  revenue: number;
  orders: number;
}

const PERIODS = ['1w', '2w', '30d', '6m', '1y', 'all'] as const;

const AXIS_TICK = { fill: 'hsl(var(--muted-foreground))', fontSize: 12 };
const AXIS_LINE = { stroke: 'hsl(var(--border))' };

const TOOLTIP_CONTENT_STYLE = {
  backgroundColor: 'hsl(var(--card))',
  border: '1px solid hsl(var(--border))',
  borderRadius: 'var(--radius)',
  color: 'hsl(var(--card-foreground))',
};
const TOOLTIP_LABEL_STYLE = { color: 'hsl(var(--card-foreground))' };
const TOOLTIP_ITEM_STYLE = { color: 'hsl(var(--card-foreground))' };

export function RevenueChart() {
  const t = useTranslations('Features.dashboard.reports.revenueChart');
  const tReports = useTranslations('Features.dashboard.reports');
  const [period, setPeriod] = useState<(typeof PERIODS)[number]>('30d');
  const locale = useLocale();
  const { data, isPending, isError, refetch } = useDashboardCharts(period);
  const chartData = (data?.data as { revenueData?: ChartData[] } | undefined)?.revenueData ?? [];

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

  return (
    <figure
      aria-label={t('title')}
      className="space-y-4"
    >
      <div className="flex justify-end">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline">{t(`periods.${period}`)}</Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            {PERIODS.map((value) => (
              <DropdownMenuItem
                key={value}
                onClick={() => setPeriod(value)}
                className={period === value ? 'bg-accent' : ''}
              >
                {t(`periods.${value}`)}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {chartData.length === 0 ? (
        <div className="flex h-[350px] items-center justify-center rounded-lg border border-dashed text-sm text-muted-foreground">
          {t('empty')}
        </div>
      ) : (
        <ResponsiveContainer
          width="100%"
          height={350}
        >
          <LineChart
            data={chartData}
            accessibilityLayer
          >
            <CartesianGrid
              strokeDasharray="3 3"
              stroke="hsl(var(--border))"
            />
            {/* date values are YYYY-MM-DD calendar keys, not instants: pin UTC
                so business zones west of it can't shift the label a day back. */}
            <XAxis
              dataKey="date"
              stroke="hsl(var(--muted-foreground))"
              tick={AXIS_TICK}
              tickLine={AXIS_LINE}
              axisLine={AXIS_LINE}
              tickFormatter={(value) => formatDate(new Date(value), { locale, timeZone: 'UTC' })}
            />
            <YAxis
              stroke="hsl(var(--muted-foreground))"
              tick={AXIS_TICK}
              tickLine={AXIS_LINE}
              axisLine={AXIS_LINE}
              tickFormatter={(value) => formatMoney(Number(value), { fractionDigits: 0 })}
            />
            <Tooltip
              contentStyle={TOOLTIP_CONTENT_STYLE}
              labelStyle={TOOLTIP_LABEL_STYLE}
              itemStyle={TOOLTIP_ITEM_STYLE}
              labelFormatter={(value) =>
                typeof value === 'string' || typeof value === 'number'
                  ? formatDate(new Date(value), { locale, timeZone: 'UTC' })
                  : ''
              }
              formatter={(value) =>
                value
                  ? [formatMoney(Number(value)), t('revenue')]
                  : [t('unavailable'), t('revenue')]
              }
            />
            <Line
              type="monotone"
              dataKey="revenue"
              stroke="hsl(var(--chart-1))"
              strokeWidth={2}
              dot={{ fill: 'hsl(var(--chart-1))' }}
              isAnimationActive={false}
            />
          </LineChart>
        </ResponsiveContainer>
      )}
      <table className="sr-only">
        <caption>{t('title')}</caption>
        <thead>
          <tr>
            <th scope="col">{t('date')}</th>
            <th scope="col">{t('revenue')}</th>
          </tr>
        </thead>
        <tbody>
          {chartData.map((point) => (
            <tr key={point.date}>
              <th scope="row">{formatDate(new Date(point.date), { locale, timeZone: 'UTC' })}</th>
              <td>{formatMoney(point.revenue)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}
