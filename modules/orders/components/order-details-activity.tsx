'use client';

import type { OrderActivityEvent } from '@/modules/orders/helpers';

import { useLocale, useTranslations } from 'next-intl';

import { formatDate, formatTime, toBusinessDateKey } from '@/lib/dates';
import { cn } from '@/lib/utils';
import {
  DETAIL_SECTION_HEADING_CLASS,
  DETAIL_SECTION_HEADING_TEXT_CLASS,
} from '@/modules/orders/components/order-details-handoff';
import {
  ORDER_STATUS_PRESENTATION,
  ORDER_STATUS_TONE_FILL_CLASS,
} from '@/modules/orders/status-presentation';
import { PAYMENT_STATUS } from '@/modules/orders/types';

interface OrderDetailsActivityProps {
  events: OrderActivityEvent[];
}

/** Full activity band below the ledger/rail grid: newest-first, dated day groups, compact dot rows. */
export function OrderDetailsActivity({ events }: OrderDetailsActivityProps) {
  const t = useTranslations('Features.dashboard.details');
  const tRow = useTranslations('Features.dashboard.table.row');
  const locale = useLocale();

  const ordered = [...events].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  const groups = new Map<string, { date: Date; events: OrderActivityEvent[] }>();
  for (const event of ordered) {
    const key = toBusinessDateKey(event.createdAt);
    const group = groups.get(key);
    if (group) {
      group.events.push(event);
    } else {
      groups.set(key, { date: event.createdAt, events: [event] });
    }
  }

  return (
    <section className="border-t border-border bg-card px-4 pt-3 pb-3.5 sm:px-5">
      <h3 className={DETAIL_SECTION_HEADING_CLASS}>{t('activity')}</h3>
      {groups.size === 0 ? (
        <p className="mt-2 text-xs text-muted-foreground">{t('activityEmpty')}</p>
      ) : (
        [...groups.entries()].map(([dayKey, group]) => (
          <div key={dayKey}>
            <h4 className={cn('mt-2.5', DETAIL_SECTION_HEADING_TEXT_CLASS)}>
              <time dateTime={dayKey}>
                {formatDate(group.date, {
                  locale,
                  weekday: 'short',
                  month: 'short',
                  day: 'numeric',
                  year: 'numeric',
                })}
              </time>
            </h4>
            <ol
              aria-label={t('activity')}
              className="mt-1.5 flex flex-col gap-1.5"
            >
              {group.events.map((event) => {
                const isPaid =
                  event.kind === 'payment' && event.paymentStatus === PAYMENT_STATUS.PAID;
                const dotClass =
                  event.kind === 'status'
                    ? ORDER_STATUS_TONE_FILL_CLASS[ORDER_STATUS_PRESENTATION[event.status].tone]
                    : isPaid
                      ? 'bg-success'
                      : 'bg-warning';
                const label =
                  event.kind === 'status'
                    ? tRow(ORDER_STATUS_PRESENTATION[event.status].labelKey)
                    : tRow(`paymentStatus.${event.paymentStatus}`);

                return (
                  <li
                    key={`${event.kind}-${event.id}`}
                    className="flex min-w-0 items-baseline gap-x-2 text-xs"
                  >
                    <span
                      aria-hidden="true"
                      className={cn('size-1.5 shrink-0 rounded-full', dotClass)}
                    />
                    <span className="min-w-0 flex-1 break-words">
                      <span className="font-medium text-foreground">{label}</span>
                      {event.actor && (
                        <span className="font-normal text-muted-foreground">
                          {' '}
                          · {event.actor.name}
                        </span>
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
          </div>
        ))
      )}
    </section>
  );
}
