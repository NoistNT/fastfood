'use client';

import { useTranslations } from 'next-intl';
import { Check } from 'lucide-react';

import { cn } from '@/lib/utils';
import {
  ORDER_STATUS_PRESENTATION,
  ORDER_STATUS_TONE_DOT_CLASS,
  type OrderStepperSlot,
} from '@/modules/orders/status-presentation';

/**
 * Kitchen progress orientation for order details: the same status labels and
 * semantic tones as `OrderStatusBadge`, with `cancelled` replacing the slot
 * where the order stopped. Non-interactive; `current`/`cancelled` use `aria-current`.
 */
export function OrderDetailsStepper({ slots }: { slots: OrderStepperSlot[] }) {
  const tDetails = useTranslations('Features.dashboard.details');
  const tRow = useTranslations('Features.dashboard.table.row');

  if (slots.length === 0) return null;

  const ordered = [...slots].sort((a, b) => a.column - b.column);

  return (
    <ol
      aria-label={tDetails('progressLabel')}
      className="mt-[13px] flex items-center border-t border-border/70 pt-[11px]"
    >
      {ordered.map((slot, index) => {
        const tone = ORDER_STATUS_PRESENTATION[slot.status].tone;
        const isCurrent = slot.state === 'current' || slot.state === 'cancelled';
        const isLast = index === ordered.length - 1;

        return (
          <li
            key={slot.column}
            className="flex min-w-0 flex-auto items-center last:flex-none"
            aria-current={isCurrent ? 'step' : undefined}
          >
            <span className="flex items-center gap-1 sm:gap-1.5">
              {slot.state === 'done' ? (
                <span className="grid size-[15px] shrink-0 place-items-center rounded-full bg-foreground/[0.72] text-card">
                  <Check
                    className="size-[10px]"
                    strokeWidth={2.4}
                    aria-hidden="true"
                  />
                </span>
              ) : slot.state === 'upcoming' ? (
                <span
                  aria-hidden="true"
                  className="size-[15px] shrink-0 rounded-full border-[1.5px] border-border bg-card"
                />
              ) : (
                <span
                  aria-hidden="true"
                  className={cn(
                    'size-[15px] shrink-0 rounded-full ring-[3px]',
                    ORDER_STATUS_TONE_DOT_CLASS[tone]
                  )}
                />
              )}
              <span
                className={cn(
                  'truncate text-xs whitespace-nowrap',
                  slot.state === 'done' && 'text-foreground/[0.78]',
                  slot.state === 'upcoming' && 'text-muted-foreground',
                  slot.state === 'current' && 'font-semibold text-foreground',
                  slot.state === 'cancelled' && 'font-semibold text-destructive'
                )}
              >
                {tRow(slot.labelKey)}
              </span>
            </span>
            {!isLast && (
              <span
                aria-hidden="true"
                className={cn(
                  'mx-[5px] h-px min-w-2.5 flex-1 sm:mx-2',
                  slot.state === 'done' ? 'bg-foreground/40' : 'bg-border'
                )}
              />
            )}
          </li>
        );
      })}
    </ol>
  );
}
