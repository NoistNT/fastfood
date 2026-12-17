'use client';

import { useLocale, useTranslations } from 'next-intl';
import Link from 'next/link';

import { TableSkeleton } from '@/modules/core/ui/skeleton-components';
import { useDashboardSummary } from '@/modules/core/hooks/use-api-cache';
import { formatDate } from '@/lib/dates';
import { formatMoney } from '@/lib/money';
import { OrderStatusBadge } from '@/modules/orders/components/order-status-badge';
import { isValidStatus } from '@/modules/orders/helpers';

interface RecentOrder {
  id: string;
  total: number;
  status: string;
  createdAt: string;
}

export function RecentOrders() {
  const t = useTranslations('Features.dashboard.overview.recentOrders');
  const { data, isPending, isError } = useDashboardSummary();
  const locale = useLocale();
  const orders = (data?.data as { recentOrders?: RecentOrder[] } | undefined)?.recentOrders ?? [];

  if (isPending) {
    return (
      <TableSkeleton
        rows={5}
        columns={3}
      />
    );
  }

  if (isError || orders.length === 0)
    return <div className="text-sm text-muted-foreground">{t('empty')}</div>;

  return (
    <div className="space-y-4">
      {orders.map((order) => (
        <div
          key={order.id}
          className="flex items-center justify-between gap-3"
        >
          <div className="min-w-0 space-y-1">
            <Link
              href="/dashboard/orders"
              className="font-mono text-sm font-medium hover:underline"
            >
              #{order.id.slice(0, 8).toUpperCase()}
            </Link>
            <p className="text-xs text-muted-foreground">
              {formatDate(new Date(order.createdAt), { locale, month: 'short' })}
            </p>
          </div>
          <div className="flex shrink-0 flex-col items-end gap-1">
            <p className="font-mono text-sm font-medium">{formatMoney(order.total)}</p>
            {isValidStatus(order.status) ? (
              <OrderStatusBadge status={order.status} />
            ) : (
              <span className="text-xs text-muted-foreground">{order.status}</span>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
