import type { StatusDatum } from '@/modules/dashboard/chart-types';

import { isValidStatus } from '@/modules/orders/helpers';
import { ORDER_STATUS, type OrderStatus } from '@/modules/orders/types';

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

export const UNKNOWN_STATUS_COLOR = 'hsl(var(--muted-foreground))';

const STATUS_ORDER: string[] = Object.values(ORDER_STATUS);

function statusRank(status: string): number {
  const index = STATUS_ORDER.indexOf(status);
  return index === -1 ? STATUS_ORDER.length : index;
}

export interface NormalizedStatusDatum {
  status: string;
  count: number;
}

/**
 * Aggregates duplicate buckets, drops zero counts, and sorts in kitchen
 * workflow order (pending → preparing → ready → completed → cancelled) with
 * unknown statuses last. Shared by the charts API and the chart model so the
 * contract and rendered order cannot drift.
 */
export function normalizeStatusData(statusData: StatusDatum[]): NormalizedStatusDatum[] {
  const totals = new Map<string, number>();
  for (const item of statusData) {
    if (!Number.isFinite(item.count) || item.count <= 0) continue;
    totals.set(item.status, (totals.get(item.status) ?? 0) + item.count);
  }
  return [...totals.entries()]
    .map(([status, count]) => ({ status, count }))
    .sort(
      (a, b) => statusRank(a.status) - statusRank(b.status) || a.status.localeCompare(b.status)
    );
}

interface StatusChartDatumBase {
  count: number;
  share: number;
  color: string;
}

export type StatusChartDatum =
  | (StatusChartDatumBase & { status: OrderStatus; known: true })
  | (StatusChartDatumBase & { status: string; known: false });

/**
 * Normalizes status buckets for display and rounds integer shares with
 * largest-remainder so the displayed percentages always add up to 100%.
 */
export function buildStatusChartModel(statusData: StatusDatum[]): StatusChartDatum[] {
  const sorted = normalizeStatusData(statusData);
  const total = sorted.reduce((sum, item) => sum + item.count, 0);
  if (total <= 0) return [];

  const exact = sorted.map((item) => ({
    ...item,
    rawShare: (item.count / total) * 100,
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
