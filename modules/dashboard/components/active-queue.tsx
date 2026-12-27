'use client';

import type { ActiveQueueOrder } from '@/modules/dashboard/summary-queries';

import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { ArrowRight } from 'lucide-react';

import { formatTime } from '@/lib/dates';
import { formatCustomerName } from '@/modules/customers/name';
import { Badge } from '@/modules/core/ui/badge';
import { Button } from '@/modules/core/ui/button';
import { Card, CardContent } from '@/modules/core/ui/card';
import {
  OverviewCardHeader,
  OverviewEmptyState,
  OverviewList,
  OverviewListRow,
} from '@/modules/dashboard/components/overview-section';
import { OrderStatusBadge } from '@/modules/orders/components/order-status-badge';

interface ActiveQueueProps {
  orders: ActiveQueueOrder[];
  total: number;
}

export function ActiveQueue({ orders, total }: ActiveQueueProps) {
  const t = useTranslations('Features.dashboard.overview.activeQueue');
  const tRow = useTranslations('Features.dashboard.table.row');
  const tOrders = useTranslations('Features.dashboard.orders');
  const locale = useLocale();
  const truncated = total > orders.length;

  return (
    <Card>
      <OverviewCardHeader
        title={t('title')}
        description={t('description')}
      />
      <CardContent className="pt-0">
        {orders.length === 0 ? (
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
        ) : (
          <>
            <OverviewList>
              {orders.map((order, index) => (
                <OverviewListRow
                  key={order.id}
                  href={`/dashboard/orders?order=${order.id}`}
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">
                      {order.contactName
                        ? formatCustomerName(order.contactName)
                        : tRow('unnamedCustomer')}
                    </p>
                    <p className="mt-0.5 font-mono text-xs text-muted-foreground">
                      #{order.id.slice(0, 6).toUpperCase()} ·{' '}
                      {formatTime(order.createdAt, { locale })}
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-col-reverse items-end gap-1.5 sm:flex-row sm:items-center sm:gap-2">
                    {index === 0 && (
                      <Badge
                        variant="outline"
                        className="shrink-0"
                      >
                        {t('oldest')}
                      </Badge>
                    )}
                    <OrderStatusBadge status={order.status} />
                  </div>
                </OverviewListRow>
              ))}
            </OverviewList>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t pt-3 text-xs text-muted-foreground">
              {truncated && <p>{t('showingOldest', { shown: orders.length, total })}</p>}
              <Link
                href="/dashboard/orders"
                data-slot="inline-link"
                className="ml-auto inline-flex items-center gap-1 rounded-sm font-medium text-link hover:underline"
              >
                {t('openBoard')}
                <ArrowRight
                  className="size-3"
                  aria-hidden="true"
                />
              </Link>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}
