import type { ActiveQueueOrder } from '@/modules/dashboard/summary-queries';

import Link from 'next/link';
import { getLocale, getTranslations } from 'next-intl/server';
import { ArrowRight } from 'lucide-react';

import { formatTime } from '@/lib/dates';
import { Badge } from '@/modules/core/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/modules/core/ui/card';
import { OrderStatusBadge } from '@/modules/orders/components/order-status-badge';

interface ActiveQueueProps {
  orders: ActiveQueueOrder[];
}

export async function ActiveQueue({ orders }: ActiveQueueProps) {
  const t = await getTranslations('Features.dashboard.overview.activeQueue');
  const tRow = await getTranslations('Features.dashboard.table.row');
  const locale = await getLocale();

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1.5">
            <CardTitle>{t('title')}</CardTitle>
            <CardDescription>{t('description')}</CardDescription>
          </div>
          <Link
            href="/dashboard/orders"
            className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-primary hover:underline"
          >
            {t('openBoard')}
            <ArrowRight
              className="size-3"
              aria-hidden="true"
            />
          </Link>
        </div>
      </CardHeader>
      <CardContent className="pt-0">
        {orders.length === 0 ? (
          <p className="py-3 text-sm text-muted-foreground">{t('empty')}</p>
        ) : (
          <ul className="space-y-1">
            {orders.map((order, index) => (
              <li key={order.id}>
                <Link
                  href={`/dashboard/orders?status=${order.status}`}
                  className="flex items-center justify-between gap-3 rounded-lg px-2 py-2 transition-colors hover:bg-accent"
                >
                  <div className="min-w-0">
                    <p className="flex min-w-0 items-center gap-2 text-sm font-medium">
                      <span className="truncate">
                        {order.contactName || tRow('unnamedCustomer')}
                      </span>
                      {index === 0 && (
                        <Badge
                          variant="outline"
                          className="shrink-0"
                        >
                          {t('oldest')}
                        </Badge>
                      )}
                    </p>
                    <p className="mt-0.5 font-mono text-[11px] text-muted-foreground">
                      #{order.id.slice(0, 6).toUpperCase()} ·{' '}
                      {formatTime(order.createdAt, { locale })}
                    </p>
                  </div>
                  <OrderStatusBadge status={order.status} />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
