'use client';

import type { OrderActivityEvent } from '@/modules/orders/helpers';
import type { PaymentMethod } from '@/modules/orders/types';

import { useLocale, useTranslations } from 'next-intl';
import { History } from 'lucide-react';

import { formatDateTime } from '@/lib/dates';
import { OrderStatusBadge } from '@/modules/orders/components/order-status-badge';
import { PaymentStatusBadge } from '@/modules/orders/components/payment-status-badge';

interface OrderDetailsActivityProps {
  events: OrderActivityEvent[];
  paymentMethod: PaymentMethod;
}

export function OrderDetailsActivity({ events, paymentMethod }: OrderDetailsActivityProps) {
  const t = useTranslations('Features.dashboard.details');
  const locale = useLocale();

  return (
    <div>
      <h3 className="mb-2 flex items-center gap-1.5 text-sm font-medium">
        <History
          className="size-4 text-muted-foreground"
          aria-hidden="true"
        />
        {t('activity')}
      </h3>
      <ol className="space-y-2 border-l-2 border-border pl-4">
        {events.map((event) => (
          <li
            key={`${event.kind}-${event.id}`}
            className="flex items-center justify-between gap-2 text-xs"
          >
            <span className="flex min-w-0 flex-wrap items-center gap-2">
              {event.kind === 'status' ? (
                <OrderStatusBadge status={event.status} />
              ) : (
                <PaymentStatusBadge
                  status={event.paymentStatus}
                  method={paymentMethod}
                />
              )}
              {event.actor && (
                <span className="truncate text-muted-foreground">{event.actor.name}</span>
              )}
            </span>
            <span className="shrink-0 font-mono text-muted-foreground">
              {formatDateTime(event.createdAt, { locale, month: 'short' })}
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}
