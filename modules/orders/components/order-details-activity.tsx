'use client';

import type { OrderActivityEvent } from '@/modules/orders/helpers';

import { useLocale, useTranslations } from 'next-intl';
import { History } from 'lucide-react';

import { formatTime } from '@/lib/dates';
import { cn } from '@/lib/utils';
import { HANDOFF_RAIL_CLASS } from '@/modules/orders/components/order-details-handoff';
import {
  ORDER_STATUS_PRESENTATION,
  ORDER_STATUS_TONE_DOT_CLASS,
} from '@/modules/orders/status-presentation';
import { PAYMENT_STATUS } from '@/modules/orders/types';

interface OrderDetailsActivityProps {
  events: OrderActivityEvent[];
  /** Render inside the muted handoff rail (uppercase label, rail shell) instead of a full-width band. */
  inRail?: boolean;
}

/** Full chronological activity list in compact dot/label/actor rows (oldest first, as merged). */
export function OrderDetailsActivity({ events, inRail = false }: OrderDetailsActivityProps) {
  const t = useTranslations('Features.dashboard.details');
  const tRow = useTranslations('Features.dashboard.table.row');
  const locale = useLocale();

  return (
    <section
      className={
        inRail ? cn(HANDOFF_RAIL_CLASS, 'sm:border-t') : 'border-t border-border px-4 py-4 sm:px-6'
      }
    >
      <h3
        className={
          inRail
            ? 'flex items-center gap-1.5 text-xs font-medium tracking-wide text-muted-foreground uppercase'
            : 'flex items-center gap-1.5 text-sm font-medium'
        }
      >
        <History
          className={inRail ? 'size-3.5 text-muted-foreground' : 'size-4 text-muted-foreground'}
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
              className="flex min-w-0 items-baseline gap-2 text-xs"
            >
              <span
                aria-hidden="true"
                className={cn('size-1.5 shrink-0 translate-y-[-1px] rounded-full', dotClass)}
              />
              <span className="min-w-0 flex-1 break-words">
                <span className="font-medium text-foreground">{label}</span>
                {event.actor && (
                  <span className="text-muted-foreground"> · {event.actor.name}</span>
                )}
              </span>
              <time
                dateTime={new Date(event.createdAt).toISOString()}
                className="shrink-0 font-mono whitespace-nowrap text-muted-foreground"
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
