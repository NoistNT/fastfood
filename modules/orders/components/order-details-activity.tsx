'use client';

import type { OrderActivityEvent } from '@/modules/orders/helpers';
import type { OrderStatusTone } from '@/modules/orders/status-presentation';

import { useLocale, useTranslations } from 'next-intl';
import { History } from 'lucide-react';

import { formatDateTime } from '@/lib/dates';
import { cn } from '@/lib/utils';
import { ORDER_STATUS_PRESENTATION } from '@/modules/orders/status-presentation';
import { PAYMENT_STATUS } from '@/modules/orders/types';

const STATUS_DOT_CLASS: Record<OrderStatusTone, string> = {
  warning: 'bg-warning',
  info: 'bg-info',
  primary: 'bg-primary',
  success: 'bg-success',
  destructive: 'bg-destructive',
};

interface OrderDetailsActivityProps {
  events: OrderActivityEvent[];
}

/** Full chronological activity list in compact dot/label/actor rows (oldest first, as merged). */
export function OrderDetailsActivity({ events }: OrderDetailsActivityProps) {
  const t = useTranslations('Features.dashboard.details');
  const tRow = useTranslations('Features.dashboard.table.row');
  const locale = useLocale();

  return (
    <section
      aria-label={t('activity')}
      className="border-t border-border px-4 py-4 sm:px-6"
    >
      <h3 className="flex items-center gap-1.5 text-sm font-medium">
        <History
          className="size-4 text-muted-foreground"
          aria-hidden="true"
        />
        {t('activity')}
      </h3>
      <ol
        aria-label={t('activity')}
        className="mt-3 space-y-2"
      >
        {events.map((event) => {
          const isPaid = event.kind === 'payment' && event.paymentStatus === PAYMENT_STATUS.PAID;
          const dotClass =
            event.kind === 'status'
              ? STATUS_DOT_CLASS[ORDER_STATUS_PRESENTATION[event.status].tone]
              : isPaid
                ? 'bg-success'
                : 'bg-muted-foreground/50';
          const label =
            event.kind === 'status'
              ? tRow(ORDER_STATUS_PRESENTATION[event.status].labelKey)
              : tRow(`paymentStatus.${event.paymentStatus}`);

          return (
            <li
              key={`${event.kind}-${event.id}`}
              className="flex min-w-0 items-baseline gap-2 text-xs"
            >
              <span
                aria-hidden="true"
                className={cn('size-1.5 shrink-0 translate-y-[-1px] rounded-full', dotClass)}
              />
              <span className="min-w-0 flex-1 break-words">
                <span className="text-muted-foreground">
                  {event.kind === 'status' ? t('activityStatusVerb') : t('activityPaymentVerb')}
                </span>{' '}
                <span className="font-medium text-foreground">{label}</span>
                {event.actor && (
                  <span className="text-muted-foreground"> · {event.actor.name}</span>
                )}
              </span>
              <time
                dateTime={new Date(event.createdAt).toISOString()}
                className="shrink-0 font-mono text-muted-foreground"
              >
                {formatDateTime(event.createdAt, { locale, month: 'short' })}
              </time>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
