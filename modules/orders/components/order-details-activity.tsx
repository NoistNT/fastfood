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
  paymentMethod: PaymentMethod | null;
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
      <ol className="relative space-y-3 border-l border-dotted border-border pl-4">
        {events.map((event) => (
          <li
            key={`${event.kind}-${event.id}`}
            className="relative grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-3 gap-y-1 text-xs before:absolute before:-left-[1.25rem] before:top-1.5 before:size-1.5 before:rounded-full before:bg-muted-foreground/40 before:content-['']"
          >
            <div className="flex min-w-0 flex-col items-start gap-1 sm:flex-row sm:flex-wrap sm:items-center sm:gap-2">
              <span className="flex min-w-0 flex-wrap items-center gap-1.5">
                <span className="text-muted-foreground">
                  {event.kind === 'status' ? t('activityStatusVerb') : t('activityPaymentVerb')}
                </span>
                {event.kind === 'status' ? (
                  <OrderStatusBadge status={event.status} />
                ) : (
                  <PaymentStatusBadge
                    status={event.paymentStatus}
                    method={paymentMethod}
                  />
                )}
              </span>
              {event.actor && (
                <span className="min-w-0 break-words text-muted-foreground">
                  {event.actor.name}
                </span>
              )}
            </div>
            <time
              dateTime={new Date(event.createdAt).toISOString()}
              className="shrink-0 whitespace-nowrap font-mono text-muted-foreground"
            >
              {formatDateTime(event.createdAt, { locale, month: 'short' })}
            </time>
          </li>
        ))}
      </ol>
    </div>
  );
}
