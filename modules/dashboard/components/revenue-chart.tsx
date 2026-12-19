'use client';

import type { RevenuePoint } from '@/modules/dashboard/chart-types';

import { useId } from 'react';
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

import { ChartSkeleton } from '@/modules/core/ui/skeleton-components/charts';
import { formatDate } from '@/lib/dates';
import { formatMoney } from '@/lib/money';
import {
  CHART_PLOT_HEIGHT,
  CHART_PLOT_HEIGHT_CLASS,
  CHART_TOOLTIP_CONTENT_STYLE,
  CHART_TOOLTIP_ITEM_STYLE,
  CHART_TOOLTIP_LABEL_STYLE,
  ChartEmpty,
  ChartError,
} from '@/modules/dashboard/components/chart-primitives';

const AXIS_TICK = { fill: 'hsl(var(--muted-foreground))', fontSize: 12 };
const AXIS_LINE = { stroke: 'hsl(var(--border))' };

interface RevenueChartProps {
  revenueData: RevenuePoint[];
  isPending: boolean;
  error: Error | null;
  onRetry?: () => void;
}

export function RevenueChart({ revenueData, isPending, error, onRetry }: RevenueChartProps) {
  const t = useTranslations('Features.dashboard.reports.revenueChart');
  const tReports = useTranslations('Features.dashboard.reports');
  const locale = useLocale();
  const instructionsId = useId();

  if (isPending) {
    return (
      <div
        role="status"
        aria-busy="true"
      >
        <span className="sr-only">{tReports('loading')}</span>
        <ChartSkeleton />
      </div>
    );
  }

  if (error) {
    return (
      <ChartError
        message={t('loadFailed')}
        retryLabel={tReports('retry')}
        onRetry={onRetry}
      />
    );
  }

  const formatDay = (value: string) => formatDate(new Date(value), { locale, timeZone: 'UTC' });

  return (
    <figure
      aria-label={t('title')}
      aria-describedby={revenueData.length > 1 ? instructionsId : undefined}
      className="space-y-4"
    >
      {revenueData.length > 1 && (
        <p
          id={instructionsId}
          className="sr-only"
        >
          {t('chartInstructions')}
        </p>
      )}
      {revenueData.length === 0 ? (
        <ChartEmpty message={t('empty')} />
      ) : revenueData.length === 1 ? (
        <div
          className={`flex ${CHART_PLOT_HEIGHT_CLASS} flex-col items-center justify-center gap-2 rounded-lg border border-dashed bg-muted/20 p-6 text-center`}
        >
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            {t('singleDayTitle')}
          </p>
          <p className="font-mono text-2xl font-semibold">{formatMoney(revenueData[0].revenue)}</p>
          <p className="text-sm text-muted-foreground">{formatDay(revenueData[0].date)}</p>
          <p className="text-xs text-muted-foreground">{t('singleDayHint')}</p>
          <p className="font-mono text-xs text-muted-foreground">
            {t('singleDayDetail', { orders: revenueData[0].orders })}
          </p>
        </div>
      ) : (
        <div
          role="img"
          aria-label={t('chartAria', { days: revenueData.length })}
        >
          <ResponsiveContainer
            width="100%"
            height={CHART_PLOT_HEIGHT}
          >
            <LineChart
              data={revenueData}
              accessibilityLayer={false}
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
                tickFormatter={formatDay}
              />
              <YAxis
                stroke="hsl(var(--muted-foreground))"
                tick={AXIS_TICK}
                tickLine={AXIS_LINE}
                axisLine={AXIS_LINE}
                tickFormatter={(value) => formatMoney(Number(value), { fractionDigits: 0 })}
              />
              <Tooltip
                contentStyle={CHART_TOOLTIP_CONTENT_STYLE}
                labelStyle={CHART_TOOLTIP_LABEL_STYLE}
                itemStyle={CHART_TOOLTIP_ITEM_STYLE}
                labelFormatter={(value) =>
                  typeof value === 'string' || typeof value === 'number'
                    ? formatDay(String(value))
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
        </div>
      )}
      {revenueData.length > 0 && (
        <table className="sr-only">
          <caption>{t('title')}</caption>
          <thead>
            <tr>
              <th scope="col">{t('date')}</th>
              <th scope="col">{t('revenue')}</th>
            </tr>
          </thead>
          <tbody>
            {revenueData.map((point) => (
              <tr key={point.date}>
                <th scope="row">{formatDay(point.date)}</th>
                <td>{formatMoney(point.revenue)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </figure>
  );
}
