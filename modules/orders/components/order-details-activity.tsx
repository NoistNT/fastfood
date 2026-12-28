'use client';

import type { OrderActivityEvent } from '@/modules/orders/helpers';

import { useLocale, useTranslations } from 'next-intl';
import { History } from 'lucide-react';

import { formatDate, formatTime, toBusinessDateKey } from '@/lib/dates';
import { cn } from '@/lib/utils';
import { DETAIL_SECTION_HEADING_CLASS } from '@/modules/orders/components/order-details-handoff';
import {
  ORDER_STATUS_PRESENTATION,
  ORDER_STATUS_TONE_FILL_CLASS,
  ORDER_STATUS_TONE_HALO_CLASS,
} from '@/modules/orders/status-presentation';
import { PAYMENT_STATUS } from '@/modules/orders/types';

interface OrderDetailsActivityProps {
  events: OrderActivityEvent[];
}

/** Full-width activity band: newest-first day ledger with a hairline rail and latest-event halo. */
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
  const orderedGroups = [...groups.entries()];

  return (
    <section className="border-t border-border bg-card px-4 pt-3 pb-3.5 sm:px-5">
      <div className="flex items-center justify-between gap-3">
        <h3 className={DETAIL_SECTION_HEADING_CLASS}>
          <History
            className="size-3.5"
            aria-hidden="true"
          />
          {t('activity')}
        </h3>
        {orderedGroups.length > 0 && (
          <span className="font-mono text-xs font-semibold text-muted-foreground">
            {t('activityCount', { count: ordered.length })}
          </span>
        )}
      </div>
      {orderedGroups.length === 0 ? (
        <p className="mt-2 text-xs text-muted-foreground">{t('activityEmpty')}</p>
      ) : (
        <div className="mt-2.5 border-t border-border">
          {orderedGroups.map(([dayKey, group], groupIndex) => {
            const weekday = formatDate(group.date, {
              locale,
              weekday: 'short',
              day: undefined,
              month: undefined,
              year: undefined,
            });
            const fullDate = formatDate(group.date, {
              locale,
              month: 'short',
              day: 'numeric',
              year: 'numeric',
            });

            return (
              <div
                key={dayKey}
                className={cn(
                  'grid gap-x-3 gap-y-1.5 py-2 sm:grid-cols-[6.75rem_minmax(0,1fr)]',
                  groupIndex > 0 && 'border-t border-border'
                )}
              >
                <h4 className="flex flex-wrap items-baseline gap-x-1.5 text-xs leading-4 font-normal text-muted-foreground sm:flex-col sm:gap-0">
                  <span className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                    {weekday}
                  </span>
                  <time
                    dateTime={dayKey}
                    className="text-xs text-muted-foreground"
                  >
                    {fullDate}
                  </time>
                </h4>
                <ol
                  aria-label={t('activity')}
                  className="flex min-w-0 flex-col"
                >
                  {group.events.map((event, eventIndex) => {
                    const isPaid =
                      event.kind === 'payment' && event.paymentStatus === PAYMENT_STATUS.PAID;
                    const tone =
                      event.kind === 'status' ? ORDER_STATUS_PRESENTATION[event.status].tone : null;
                    const dotClass =
                      event.kind === 'status' && tone
                        ? ORDER_STATUS_TONE_FILL_CLASS[tone]
                        : isPaid
                          ? 'bg-success'
                          : 'bg-link';
                    const haloClass =
                      event.kind === 'status' && tone
                        ? ORDER_STATUS_TONE_HALO_CLASS[tone]
                        : isPaid
                          ? 'bg-success/20'
                          : 'bg-link/20';
                    const label =
                      event.kind === 'status'
                        ? tRow(ORDER_STATUS_PRESENTATION[event.status].labelKey)
                        : tRow(`paymentStatus.${event.paymentStatus}`);
                    const isFirst = eventIndex === 0;
                    const isLast = eventIndex === group.events.length - 1;
                    const isLatest = groupIndex === 0 && eventIndex === 0;

                    return (
                      <li
                        key={`${event.kind}-${event.id}`}
                        className="relative grid grid-cols-[0.5rem_minmax(0,1fr)_auto] items-start gap-x-2 py-0.5 text-xs leading-4"
                      >
                        {!(isFirst && isLast) && (
                          <span
                            aria-hidden="true"
                            className={cn(
                              'absolute left-[3.5px] w-px bg-border',
                              isFirst ? 'top-2.5 bottom-0' : isLast ? 'top-0 h-2.5' : 'inset-y-0'
                            )}
                          />
                        )}
                        <span className="relative z-10 flex h-4 items-center justify-center">
                          {isLatest && (
                            <span
                              aria-hidden="true"
                              className={cn(
                                'absolute top-1/2 left-1/2 size-[1.125rem] -translate-x-1/2 -translate-y-1/2 rounded-full',
                                haloClass
                              )}
                            />
                          )}
                          <span
                            aria-hidden="true"
                            className={cn(
                              'relative size-1.5 shrink-0 rounded-full ring-2 ring-card',
                              dotClass
                            )}
                          />
                        </span>
                        <span className="min-w-0 break-words">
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
                          className="shrink-0 font-mono text-xs whitespace-nowrap text-muted-foreground tabular-nums"
                        >
                          {formatTime(event.createdAt, { locale })}
                        </time>
                      </li>
                    );
                  })}
                </ol>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
