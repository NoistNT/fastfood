import type { RecentOrderSummary } from '@/modules/dashboard/summary-queries';

import Link from 'next/link';
import { getLocale, getTranslations } from 'next-intl/server';

import { formatDate, toBusinessDateKey } from '@/lib/dates';
import { formatMoney } from '@/lib/money';
import { OrderStatusBadge } from '@/modules/orders/components/order-status-badge';
import { isValidStatus } from '@/modules/orders/helpers';

interface RecentOrdersProps {
  orders: RecentOrderSummary[];
}

export async function RecentOrders({ orders }: RecentOrdersProps) {
  const t = await getTranslations('Features.dashboard.overview.recentOrders');
  const locale = await getLocale();

  if (orders.length === 0) return <div className="text-sm text-muted-foreground">{t('empty')}</div>;

  return (
    <div className="space-y-4">
      {orders.map((order) => (
        <div
          key={order.id}
          className="flex items-center justify-between gap-3"
        >
          <div className="min-w-0 space-y-1">
            <Link
              href={`/dashboard/orders?date=${toBusinessDateKey(new Date(order.createdAt))}`}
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
