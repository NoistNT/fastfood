'use client';

import type { ActiveQueueOrder } from '@/modules/dashboard/summary-queries';

import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { ArrowRight } from 'lucide-react';

import { formatTime } from '@/lib/dates';
import { Badge } from '@/modules/core/ui/badge';
import { Button } from '@/modules/core/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/modules/core/ui/card';
import { OrderStatusBadge } from '@/modules/orders/components/order-status-badge';

interface ActiveQueueProps {
  orders: ActiveQueueOrder[];
  total?: number;
}

export function ActiveQueue({ orders, total = orders.length }: ActiveQueueProps) {
  const t = useTranslations('Features.dashboard.overview.activeQueue');
  const tRow = useTranslations('Features.dashboard.table.row');
  const tOrders = useTranslations('Features.dashboard.orders');
  const locale = useLocale();
  const truncated = total > orders.length;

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
            className="inline-flex shrink-0 items-center gap-1 rounded-sm text-xs font-medium text-primary hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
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
        ) : (
          <>
            <ul className="space-y-1">
              {orders.map((order, index) => (
                <li key={order.id}>
                  <Link
                    href={`/dashboard/orders?order=${order.id}`}
                    className="flex items-center justify-between gap-3 rounded-lg px-2 py-2 transition-colors hover:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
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
            {truncated && (
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t pt-3 text-xs text-muted-foreground">
                <p>{t('showingOldest', { shown: orders.length, total })}</p>
                <Link
                  href="/dashboard/orders"
                  className="inline-flex items-center gap-1 rounded-sm font-medium text-primary hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                >
                  {t('viewAll')}
                  <ArrowRight
                    className="size-3"
                    aria-hidden="true"
                  />
                </Link>
              </div>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}
