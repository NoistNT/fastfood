'use client';

import { useTranslations } from 'next-intl';
import { Check } from 'lucide-react';

import { cn } from '@/lib/utils';
import {
  ORDER_STATUS_PRESENTATION,
  type OrderStatusTone,
  type OrderStepperSlot,
} from '@/modules/orders/status-presentation';

const COLUMN_CLASS: Record<OrderStepperSlot['column'], string> = {
  1: 'col-start-1',
  2: 'col-start-2',
  3: 'col-start-3',
  4: 'col-start-4',
};

const TONE_DOT_CLASS: Record<OrderStatusTone, string> = {
  warning: 'bg-warning ring-warning/15',
  info: 'bg-info ring-info/15',
  primary: 'bg-primary ring-primary/15',
  success: 'bg-success ring-success/15',
  destructive: 'bg-destructive ring-destructive/15',
};

/**
 * Kitchen progress orientation for order details: the same status labels and
 * semantic tones as `OrderStatusBadge`, with `cancelled` replacing the slot
 * where the order stopped. Non-interactive; `current`/`cancelled` use `aria-current`.
 */
export function OrderDetailsStepper({ slots }: { slots: OrderStepperSlot[] }) {
  const tDetails = useTranslations('Features.dashboard.details');
  const tRow = useTranslations('Features.dashboard.table.row');

  if (slots.length === 0) return null;

  const byColumn = new Map(slots.map((slot) => [slot.column, slot] as const));

  return (
    <ol
      aria-label={tDetails('progressLabel')}
      className="mt-3 grid grid-cols-4 items-start border-t border-border/70 pt-3"
    >
      {[1, 2, 3, 4].map((column) => {
        const slot = byColumn.get(column as OrderStepperSlot['column']);
        if (!slot) return null;

        const tone = ORDER_STATUS_PRESENTATION[slot.status].tone;
        const nextSlot = byColumn.get((column + 1) as OrderStepperSlot['column']);
        const isCurrent = slot.state === 'current' || slot.state === 'cancelled';

        return (
          <li
            key={slot.column}
            className={cn(
              'relative flex min-w-0 flex-col items-start gap-1.5',
              COLUMN_CLASS[slot.column]
            )}
            aria-current={isCurrent ? 'step' : undefined}
          >
            {nextSlot ? (
              <span
                aria-hidden="true"
                className="absolute top-[7px] left-[14px] right-[-7px] h-px bg-border"
              />
            ) : null}
            <span className="relative flex flex-col items-start gap-1.5">
              {slot.state === 'done' ? (
                <span className="grid size-3.5 shrink-0 place-items-center rounded-full bg-foreground/70 text-card">
                  <Check
                    className="size-2.5"
                    strokeWidth={3}
                    aria-hidden="true"
                  />
                </span>
              ) : slot.state === 'upcoming' ? (
                <span
                  aria-hidden="true"
                  className="size-3.5 shrink-0 rounded-full border-[1.5px] border-border bg-card"
                />
              ) : (
                <span
                  aria-hidden="true"
                  className={cn('size-3.5 shrink-0 rounded-full ring-4', TONE_DOT_CLASS[tone])}
                />
              )}
              <span
                className={cn(
                  'text-xs',
                  (slot.state === 'done' || slot.state === 'upcoming') && 'text-muted-foreground',
                  slot.state === 'current' && 'font-semibold text-foreground',
                  slot.state === 'cancelled' && 'text-destructive font-semibold'
                )}
              >
                {tRow(slot.labelKey)}
              </span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}
