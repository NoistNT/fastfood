'use client';

import type { StatusDatum } from '@/modules/dashboard/chart-types';

import { useId } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from 'recharts';

import { ChartSkeleton } from '@/modules/core/ui/skeleton-components/charts';
import { OrderStatusBadge } from '@/modules/orders/components/order-status-badge';
import { ORDER_STATUS_PRESENTATION } from '@/modules/orders/status-presentation';
import {
  CHART_PLOT_HEIGHT,
  CHART_TOOLTIP_CONTENT_STYLE,
  CHART_TOOLTIP_ITEM_STYLE,
  CHART_TOOLTIP_LABEL_STYLE,
  ChartEmpty,
  ChartError,
  ChartLoading,
} from '@/modules/dashboard/components/chart-primitives';
import { buildStatusChartModel } from '@/modules/dashboard/status-data';

interface OrdersStatusChartProps {
  statusData: StatusDatum[];
  isPending: boolean;
  error: Error | null;
}

export function OrdersStatusChart({ statusData, isPending, error }: OrdersStatusChartProps) {
  const t = useTranslations('Features.dashboard.reports.statusChart');
  const tReports = useTranslations('Features.dashboard.reports');
  const tRow = useTranslations('Features.dashboard.table.row');
  const locale = useLocale();
  const instructionsId = useId();
  const model = buildStatusChartModel(statusData);

  if (isPending) {
    return (
      <ChartLoading label={tReports('loading')}>
        <ChartSkeleton />
      </ChartLoading>
    );
  }

  if (error) {
    return <ChartError message={t('loadFailed')} />;
  }

  if (model.length === 0) {
    return <ChartEmpty message={t('empty')} />;
  }

  const total = model.reduce((sum, item) => sum + item.count, 0);
  const percentFormatter = new Intl.NumberFormat(locale, {
    style: 'percent',
    maximumFractionDigits: 0,
  });
  const formatShare = (share: number) => percentFormatter.format(share / 100);
  const statusLabel = (item: (typeof model)[number]) =>
    item.known ? tRow(ORDER_STATUS_PRESENTATION[item.status].labelKey) : item.status;
  const chartData = model.map((item) => ({
    name: statusLabel(item),
    value: item.count,
    color: item.color,
  }));

  return (
    <figure
      aria-label={t('title')}
      aria-describedby={instructionsId}
      className="space-y-4"
    >
      <p
        id={instructionsId}
        className="sr-only"
      >
        {t('chartInstructions')}
      </p>
      <div
        role="img"
        aria-label={t('chartAria', { total: total.toLocaleString(locale) })}
      >
        <ResponsiveContainer
          width="100%"
          height={CHART_PLOT_HEIGHT}
        >
          <PieChart accessibilityLayer={false}>
            <Pie
              data={chartData}
              cx="50%"
              cy="50%"
              outerRadius={80}
              stroke={chartData.length > 1 ? 'hsl(var(--card))' : 'none'}
              strokeWidth={2}
              dataKey="value"
              isAnimationActive={false}
            >
              {model.map((item) => (
                <Cell
                  key={item.status}
                  fill={item.color}
                />
              ))}
            </Pie>
            <Tooltip
              contentStyle={CHART_TOOLTIP_CONTENT_STYLE}
              labelStyle={CHART_TOOLTIP_LABEL_STYLE}
              itemStyle={CHART_TOOLTIP_ITEM_STYLE}
              formatter={(value, name) => [Number(value).toLocaleString(locale), String(name)]}
            />
          </PieChart>
        </ResponsiveContainer>
      </div>
      <ul
        aria-label={t('legendLabel')}
        className="space-y-2"
      >
        {model.map((item) => (
          <li
            key={item.status}
            className="flex items-center gap-2 text-sm"
          >
            <span
              className="size-2.5 shrink-0 rounded-full"
              style={{ backgroundColor: item.color }}
              aria-hidden="true"
            />
            {item.known ? (
              <OrderStatusBadge status={item.status} />
            ) : (
              <span className="font-mono text-xs">{item.status}</span>
            )}
            <span className="ml-auto font-mono text-xs tabular-nums">
              {item.count.toLocaleString(locale)}
            </span>
            <span className="w-10 text-right font-mono text-xs tabular-nums text-muted-foreground">
              {formatShare(item.share)}
            </span>
          </li>
        ))}
      </ul>
      <table className="sr-only">
        <caption>{t('title')}</caption>
        <thead>
          <tr>
            <th scope="col">{t('status')}</th>
            <th scope="col">{t('orders')}</th>
            <th scope="col">{tReports('revenueChart.share')}</th>
          </tr>
        </thead>
        <tbody>
          {model.map((item) => (
            <tr key={item.status}>
              <th scope="row">{statusLabel(item)}</th>
              <td>{item.count}</td>
              <td>{formatShare(item.share)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}
