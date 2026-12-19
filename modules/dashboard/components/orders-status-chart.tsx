'use client';

import type { StatusDatum } from '@/modules/dashboard/chart-types';

import { useId } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from 'recharts';

import { ChartSkeleton } from '@/modules/core/ui/skeleton-components/charts';
import { ORDER_STATUS, type OrderStatus } from '@/modules/orders/types';
import { OrderStatusBadge } from '@/modules/orders/components/order-status-badge';
import { isValidStatus } from '@/modules/orders/helpers';
import {
  CHART_PLOT_HEIGHT,
  CHART_TOOLTIP_CONTENT_STYLE,
  CHART_TOOLTIP_ITEM_STYLE,
  CHART_TOOLTIP_LABEL_STYLE,
  ChartEmpty,
  ChartError,
} from '@/modules/dashboard/components/chart-primitives';

/**
 * Semantic fills mirror the OrderStatusBadge variants (warning, info,
 * primary, success, destructive) so the chart never reassigns meaning by
 * array index. The workflow order follows ORDER_STATUS declaration order.
 */
export const STATUS_CHART_COLORS: Record<OrderStatus, string> = {
  [ORDER_STATUS.PENDING]: 'hsl(var(--warning))',
  [ORDER_STATUS.PREPARING]: 'hsl(var(--info))',
  [ORDER_STATUS.READY]: 'hsl(var(--primary))',
  [ORDER_STATUS.COMPLETED]: 'hsl(var(--success))',
  [ORDER_STATUS.CANCELLED]: 'hsl(var(--destructive))',
};

const UNKNOWN_STATUS_COLOR = 'hsl(var(--muted-foreground))';

export interface StatusChartDatum {
  status: string;
  count: number;
  share: number;
  color: string;
  known: boolean;
}

/**
 * Normalizes status buckets for display: aggregates duplicate statuses, drops
 * zero counts, sorts in kitchen-workflow order with unknown statuses last,
 * assigns semantic colors, and rounds integer shares with largest-remainder so
 * the displayed percentages always add up to 100%.
 */
export function buildStatusChartModel(statusData: StatusDatum[]): StatusChartDatum[] {
  const totals = new Map<string, number>();
  for (const item of statusData) {
    if (!Number.isFinite(item.count) || item.count <= 0) continue;
    totals.set(item.status, (totals.get(item.status) ?? 0) + item.count);
  }
  const statusOrder: string[] = Object.values(ORDER_STATUS);
  const rank = (status: string) => {
    const index = statusOrder.indexOf(status);
    return index === -1 ? statusOrder.length : index;
  };
  const sorted = [...totals.entries()].sort(([a], [b]) => rank(a) - rank(b) || a.localeCompare(b));
  const total = sorted.reduce((sum, [, count]) => sum + count, 0);
  if (total <= 0) return [];

  const exact = sorted.map(([status, count]) => ({
    status,
    count,
    rawShare: (count / total) * 100,
  }));
  const shares = exact.map((entry) => Math.floor(entry.rawShare));
  let remainder = 100 - shares.reduce((sum, share) => sum + share, 0);
  const byFraction = exact
    .map((entry, index) => ({ index, fraction: entry.rawShare - Math.floor(entry.rawShare) }))
    .sort((a, b) => b.fraction - a.fraction || a.index - b.index);
  for (let index = 0; index < byFraction.length && remainder > 0; index += 1) {
    shares[byFraction[index].index] += 1;
    remainder -= 1;
  }

  return exact.map((entry, index) => {
    if (isValidStatus(entry.status)) {
      return {
        status: entry.status,
        count: entry.count,
        share: shares[index],
        color: STATUS_CHART_COLORS[entry.status],
        known: true,
      };
    }
    return {
      status: entry.status,
      count: entry.count,
      share: shares[index],
      color: UNKNOWN_STATUS_COLOR,
      known: false,
    };
  });
}

interface OrdersStatusChartProps {
  statusData: StatusDatum[];
  isPending: boolean;
  error: Error | null;
  onRetry?: () => void;
}

export function OrdersStatusChart({
  statusData,
  isPending,
  error,
  onRetry,
}: OrdersStatusChartProps) {
  const t = useTranslations('Features.dashboard.reports.statusChart');
  const tReports = useTranslations('Features.dashboard.reports');
  const tStatus = useTranslations('Features.dashboard.table.row.status');
  const locale = useLocale();
  const instructionsId = useId();
  const model = buildStatusChartModel(statusData);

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

  if (model.length === 0) {
    return <ChartEmpty message={t('empty')} />;
  }

  const total = model.reduce((sum, item) => sum + item.count, 0);
  const percentFormatter = new Intl.NumberFormat(locale, {
    style: 'percent',
    maximumFractionDigits: 0,
  });
  const formatShare = (share: number) => percentFormatter.format(share / 100);
  const chartData = model.map((item) => ({
    name: item.known ? tStatus(item.status) : item.status,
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
            {item.known && isValidStatus(item.status) ? (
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
              <th scope="row">
                {item.known && isValidStatus(item.status) ? tStatus(item.status) : item.status}
              </th>
              <td>{item.count}</td>
              <td>{formatShare(item.share)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}
