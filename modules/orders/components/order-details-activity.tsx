'use client';

import type { OrderActivityEvent } from '@/modules/orders/helpers';

import { useLocale, useTranslations } from 'next-intl';

import { formatTime } from '@/lib/dates';
import { cn } from '@/lib/utils';
import { DETAIL_SECTION_HEADING_CLASS } from '@/modules/orders/components/order-details-handoff';
import {
  ORDER_STATUS_PRESENTATION,
  ORDER_STATUS_TONE_DOT_CLASS,
} from '@/modules/orders/status-presentation';
import { PAYMENT_STATUS } from '@/modules/orders/types';

interface OrderDetailsActivityProps {
  events: OrderActivityEvent[];
}

/** Full chronological activity band below the ledger/rail grid: compact dot/label/actor/time rows. */
export function OrderDetailsActivity({ events }: OrderDetailsActivityProps) {
  const t = useTranslations('Features.dashboard.details');
  const tRow = useTranslations('Features.dashboard.table.row');
  const locale = useLocale();

  return (
    <section className="border-t border-border bg-card px-[15px] pt-[11px] pb-[13px] sm:px-5">
      <h3 className={DETAIL_SECTION_HEADING_CLASS}>{t('activity')}</h3>
      <ol
        aria-label={t('activity')}
        className="mt-[7px] flex flex-col gap-1.5"
      >
        {events.map((event) => {
          const isPaid = event.kind === 'payment' && event.paymentStatus === PAYMENT_STATUS.PAID;
          const dotClass =
            event.kind === 'status'
              ? ORDER_STATUS_TONE_DOT_CLASS[ORDER_STATUS_PRESENTATION[event.status].tone]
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
              className="grid min-w-0 grid-cols-[8px_minmax(0,1fr)_auto] items-baseline gap-x-[7px] text-xs"
            >
              <span
                aria-hidden="true"
                className={cn('size-1.5 justify-self-center rounded-full', dotClass)}
              />
              <span className="min-w-0 break-words">
                <span className="font-medium text-foreground">{label}</span>
                {event.actor && (
                  <span className="font-normal text-muted-foreground"> · {event.actor.name}</span>
                )}
              </span>
              <time
                dateTime={new Date(event.createdAt).toISOString()}
                className="shrink-0 font-mono text-xs whitespace-nowrap text-muted-foreground"
              >
                {formatTime(event.createdAt, { locale })}
              </time>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
