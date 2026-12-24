'use client';

import { useTranslations } from 'next-intl';

import { cn } from '@/lib/utils';
import {
  KITCHEN_WORKFLOW_STEPS,
  ORDER_STATUS_PRESENTATION,
  ORDER_STATUS_TONE_FILL_CLASS,
  type OrderStepperSlot,
} from '@/modules/orders/status-presentation';

/**
 * Kitchen progress orientation for order details. Desktop shows a four-step
 * progress track with labels beneath each segment; mobile condenses to a
 * compact step summary above the same segments.
 */
export function OrderDetailsStepper({ slots }: { slots: OrderStepperSlot[] }) {
  const tDetails = useTranslations('Features.dashboard.details');
  const tRow = useTranslations('Features.dashboard.table.row');

  if (slots.length === 0) return null;

  const ordered = [...slots].sort((a, b) => a.column - b.column);
  const activeSlot =
    ordered.find((slot) => slot.state === 'current' || slot.state === 'cancelled') ??
    ordered[ordered.length - 1];
  const activeStatus = activeSlot?.status ?? ordered[0].status;

  return (
    <div className="mt-3.5">
      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 sm:hidden">
        <p className="text-sm font-bold text-foreground">
          {tDetails('stepOf', {
            step: activeSlot?.column ?? 1,
            total: KITCHEN_WORKFLOW_STEPS.length,
            status: tRow(ORDER_STATUS_PRESENTATION[activeStatus].labelKey),
          })}
        </p>
        <p className="text-xs text-muted-foreground">
          {tDetails(`statusDescription.${activeStatus}`)}
        </p>
      </div>
      <ol
        aria-label={tDetails('progressLabel')}
        className="mt-2 flex items-start gap-1.5 sm:mt-0 sm:gap-2"
      >
        {ordered.map((slot) => {
          const tone = ORDER_STATUS_PRESENTATION[slot.status].tone;
          const isCurrent = slot.state === 'current' || slot.state === 'cancelled';

          return (
            <li
              key={slot.column}
              className="flex min-w-0 flex-1 flex-col gap-1.5"
              aria-current={isCurrent ? 'step' : undefined}
            >
              <span
                aria-hidden="true"
                className={cn(
                  'h-1.5 w-full rounded-full',
                  slot.state === 'done' && 'bg-foreground/65',
                  slot.state === 'current' && ORDER_STATUS_TONE_FILL_CLASS[tone],
                  slot.state === 'cancelled' && 'bg-destructive',
                  slot.state === 'upcoming' && 'bg-border'
                )}
              />
              <span
                className={cn(
                  'hidden truncate text-xs whitespace-nowrap sm:block',
                  slot.state === 'done' && 'text-foreground/80',
                  slot.state === 'upcoming' && 'text-muted-foreground',
                  slot.state === 'current' && 'font-semibold text-foreground',
                  slot.state === 'cancelled' && 'font-semibold text-destructive'
                )}
              >
                {tRow(slot.labelKey)}
              </span>
              <span className="sr-only sm:hidden">{tRow(slot.labelKey)}</span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
