'use client';

import type { RecentOrderSummary } from '@/modules/dashboard/summary-queries';

import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';

import { formatMoney } from '@/lib/money';
import { Button } from '@/modules/core/ui/button';
import { OrderStatusBadge } from '@/modules/orders/components/order-status-badge';
import { isValidStatus } from '@/modules/orders/helpers';

interface RecentOrdersProps {
  orders: RecentOrderSummary[];
}

export function RecentOrders({ orders }: RecentOrdersProps) {
  const t = useTranslations('Features.dashboard.overview.recentOrders');
  const tRow = useTranslations('Features.dashboard.table.row');
  const tOrders = useTranslations('Features.dashboard.orders');
  const locale = useLocale();

  if (orders.length === 0) {
    return (
      <div className="flex flex-col items-start gap-3 py-2 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-muted-foreground">{t('empty')}</p>
        <Button
          variant="outline"
          size="sm"
          asChild
        >
          <Link href="/dashboard/orders/new">{tOrders('newOrder')}</Link>
        </Button>
      </div>
    );
  }

  return (
    <ul className="divide-y rounded-lg border">
      {orders.map((order) => (
        <li
          key={order.id}
          className="first:rounded-t-lg last:rounded-b-lg transition-colors hover:bg-accent"
        >
          <Link
            href={`/dashboard/orders?order=${order.id}`}
            className="flex items-center justify-between gap-3 px-3 py-2.5"
          >
            <div className="min-w-0 space-y-1">
              <p className="truncate text-sm font-medium">
                {order.contactName || tRow('unnamedCustomer')}
              </p>
              <p className="font-mono text-xs text-muted-foreground">
                #{order.id.slice(0, 8).toUpperCase()} · {tRow(`type.${order.orderType}`)}
              </p>
            </div>
            <div className="flex shrink-0 flex-col items-end gap-1">
              <p className="font-mono text-sm font-medium">
                {formatMoney(order.total, { locale })}
              </p>
              {isValidStatus(order.status) ? (
                <OrderStatusBadge status={order.status} />
              ) : (
                <span className="text-xs text-muted-foreground">{order.status}</span>
              )}
            </div>
          </Link>
        </li>
      ))}
    </ul>
  );
}
