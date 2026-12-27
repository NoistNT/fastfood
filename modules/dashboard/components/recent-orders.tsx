'use client';

import type { RecentOrderSummary } from '@/modules/dashboard/summary-queries';

import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';

import { formatMoney } from '@/lib/money';
import { formatCustomerName } from '@/modules/customers/name';
import { Button } from '@/modules/core/ui/button';
import {
  OverviewEmptyState,
  OverviewList,
  OverviewListRow,
} from '@/modules/dashboard/components/overview-section';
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
      <OverviewEmptyState
        message={t('empty')}
        action={
          <Button
            variant="outline"
            size="sm"
            asChild
          >
            <Link href="/dashboard/orders/new">{tOrders('newOrder')}</Link>
          </Button>
        }
      />
    );
  }

  return (
    <OverviewList>
      {orders.map((order) => (
        <OverviewListRow
          key={order.id}
          href={`/dashboard/orders?order=${order.id}`}
        >
          <div className="min-w-0 space-y-1">
            <p className="truncate text-sm font-medium">
              {order.contactName ? formatCustomerName(order.contactName) : tRow('unnamedCustomer')}
            </p>
            <p className="text-xs text-muted-foreground">
              <span className="font-mono">#{order.id.slice(0, 8).toUpperCase()}</span> ·{' '}
              {tRow(`type.${order.orderType}`)}
            </p>
          </div>
          <div className="flex shrink-0 flex-col items-end gap-1">
            <p className="font-mono text-sm font-medium">{formatMoney(order.total, { locale })}</p>
            {isValidStatus(order.status) ? (
              <OrderStatusBadge status={order.status} />
            ) : (
              <span className="text-xs text-muted-foreground">{order.status}</span>
            )}
          </div>
        </OverviewListRow>
      ))}
    </OverviewList>
  );
}
