'use client';

import { useTranslations } from 'next-intl';

import { cn } from '@/lib/utils';
import {
  KITCHEN_WORKFLOW_STEPS,
  ORDER_STATUS_PRESENTATION,
  ORDER_STATUS_TONE_FILL_CLASS,
  ORDER_STATUS_TONE_HALO_CLASS,
  type OrderStepperSlot,
} from '@/modules/orders/status-presentation';

/**
 * Kitchen progress orientation for order details. Desktop shows a four-step
 * node rail with labels beneath; mobile condenses to a compact step summary
 * above the same rail.
 */
export function OrderDetailsStepper({ slots }: { slots: OrderStepperSlot[] }) {
  const tDetails = useTranslations('Features.dashboard.details');
  const tRow = useTranslations('Features.dashboard.table.row');

  if (slots.length === 0) return null;

  const ordered = [...slots].sort((a, b) => a.column - b.column);
  const activeSlot =
    ordered.find((slot) => slot.state === 'current' || slot.state === 'cancelled') ??
    ordered[ordered.length - 1];
  if (!activeSlot) return null;

  const activeStatus = activeSlot.status;
  const activeIndex = ordered.indexOf(activeSlot);
  const slotCount = ordered.length;
  const progress = slotCount > 1 ? (activeIndex / (slotCount - 1)) * 100 : 0;
  const isCancelledTrack = activeSlot.state === 'cancelled';
  const columnWeights = slotCount === 1 ? [1] : [0.5, ...Array(slotCount - 2).fill(1), 0.5];
  const columnTemplate = columnWeights.map((weight) => `${weight}fr`).join(' ');

  return (
    <div className="mt-3.5">
      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 sm:hidden">
        <p className="text-sm font-bold text-foreground">
          {tDetails('stepOf', {
            step: activeSlot.column,
            total: KITCHEN_WORKFLOW_STEPS.length,
            status: tRow(ORDER_STATUS_PRESENTATION[activeStatus].labelKey),
          })}
        </p>
        <p className="text-xs text-muted-foreground">
          {tDetails(`statusDescription.${activeStatus}`)}
        </p>
      </div>
      <div className="relative mt-2 sm:mt-0">
        {slotCount > 1 && (
          <div
            aria-hidden="true"
            data-slot="order-stepper-track"
            className="pointer-events-none absolute top-2.5 right-0 left-0 h-0.5 -translate-y-1/2"
          >
            <span className="absolute inset-0 rounded-full bg-stone/35" />
            <span
              data-slot="order-stepper-progress"
              className={cn(
                'absolute inset-y-0 left-0 rounded-full',
                isCancelledTrack ? 'bg-destructive/55' : 'bg-foreground/55'
              )}
              style={{ width: `${progress}%` }}
            />
          </div>
        )}
        <ol
          aria-label={tDetails('progressLabel')}
          className="relative m-0 grid list-none p-0"
          style={{ gridTemplateColumns: columnTemplate }}
        >
          {ordered.map((slot, index) => {
            const tone = ORDER_STATUS_PRESENTATION[slot.status].tone;
            const isCurrent = slot.state === 'current' || slot.state === 'cancelled';
            const isFirst = index === 0;
            const isLast = index === slotCount - 1;
            const position = slotCount > 1 ? (index / (slotCount - 1)) * 100 : 50;

            return (
              <li
                key={slot.column}
                className="flex min-w-0 flex-col pt-5 sm:pt-7"
                aria-current={isCurrent ? 'step' : undefined}
              >
                <span
                  className="absolute top-0 flex size-5 -translate-x-1/2 items-center justify-center"
                  style={{ left: `${position}%` }}
                >
                  {isCurrent ? (
                    <>
                      <span
                        aria-hidden="true"
                        className={cn(
                          'absolute size-5 rounded-full',
                          ORDER_STATUS_TONE_HALO_CLASS[tone]
                        )}
                      />
                      <span
                        aria-hidden="true"
                        data-slot="order-stepper-node"
                        className={cn(
                          'relative size-3 rounded-full ring-2 ring-card',
                          ORDER_STATUS_TONE_FILL_CLASS[tone]
                        )}
                      />
                    </>
                  ) : slot.state === 'done' ? (
                    <span
                      aria-hidden="true"
                      data-slot="order-stepper-node"
                      className="size-2.5 rounded-full bg-foreground/60"
                    />
                  ) : (
                    <span
                      aria-hidden="true"
                      data-slot="order-stepper-node"
                      className="size-3 rounded-full border-2 border-stone/60 bg-card"
                    />
                  )}
                </span>
                <span
                  className={cn(
                    'hidden w-full truncate text-xs whitespace-nowrap sm:block',
                    isFirst ? 'text-left' : isLast ? 'text-right' : 'text-center',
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
    </div>
  );
}
