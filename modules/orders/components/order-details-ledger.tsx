'use client';

import type { OrderDetailsData } from '@/modules/orders/types';

import { useLocale, useTranslations } from 'next-intl';

import { formatMoney } from '@/lib/money';
import { cn } from '@/lib/utils';
import { isDeliveryFeePending } from '@/modules/orders/helpers';
import { ORDER_TYPE, PAYMENT_STATUS } from '@/modules/orders/types';

interface OrderItemLine {
  id: number;
  name: string;
  quantity: number;
  subtotal: string;
}

interface OrderDetailsLedgerProps {
  order: OrderDetailsData;
  feePendingActionable: boolean;
  onFeePendingFocus?: () => void;
  items: OrderItemLine[];
}

/** Receipt surface: item rows, kitchen notes, dashed tear, Food/Delivery/Total math, and the dot payment line. */
export function OrderDetailsLedger({
  order,
  feePendingActionable,
  onFeePendingFocus,
  items,
}: OrderDetailsLedgerProps) {
  const t = useTranslations('Features.dashboard.details');
  const tRow = useTranslations('Features.dashboard.table.row');
  const locale = useLocale();
  const feePending = isDeliveryFeePending(order);
  const isDelivery = order.orderType === ORDER_TYPE.DELIVERY;
  const paymentStatus = order.paymentStatus;
  const showDeliveryRow = isDelivery;
  const unitCount = items.reduce((total, item) => total + item.quantity, 0);

  const deliveryValue =
    order.deliveryFee !== null ? (
      <span className="font-mono text-[0.79rem]">{formatMoney(order.deliveryFee, { locale })}</span>
    ) : feePending && feePendingActionable ? (
      <button
        type="button"
        data-slot="inline-link"
        onClick={onFeePendingFocus}
        className="text-[0.78rem] font-medium text-warning underline decoration-dotted underline-offset-[3px]"
      >
        {tRow('deliveryFeePending')}
      </button>
    ) : feePending ? (
      <span className="text-warning">{tRow('deliveryFeePending')}</span>
    ) : (
      '—'
    );

  return (
    <section
      aria-label={t('items')}
      className="min-w-0 px-[15px] pt-[13px] pb-[14px] sm:px-5 sm:pt-[15px] sm:pb-4"
    >
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-[0.72rem] font-semibold tracking-[0.055em] text-muted-foreground uppercase">
          {t('items')}
        </h3>
        <span className="font-mono text-xs text-muted-foreground">
          {t('unitsCount', { count: unitCount })}
        </span>
      </div>
      <ul className="mt-[7px]">
        {items.map(({ id, name, quantity, subtotal }) => (
          <li
            key={id}
            className="flex min-w-0 items-baseline justify-between gap-2.5 py-1.5 text-sm"
          >
            <span className="flex min-w-0 items-baseline gap-[9px]">
              <span className="w-[1.85rem] flex-none font-mono text-xs font-medium text-muted-foreground">
                {quantity}×
              </span>
              <span className="min-w-0 break-words">{name}</span>
            </span>
            <span className="shrink-0 font-mono text-xs">{formatMoney(subtotal, { locale })}</span>
          </li>
        ))}
      </ul>

      {order.notes && (
        <div className="mt-[9px] rounded-[9px] border border-warning/30 bg-warning/[12%] px-[11px] py-2">
          <p className="mb-0.5 text-[0.7rem] font-semibold text-warning">{t('notes')}</p>
          <p className="text-[0.8rem] leading-[1.42] break-words">{order.notes}</p>
        </div>
      )}

      <div
        data-slot="order-money"
        className="mt-[13px] border-t border-dashed border-border pt-[10px]"
      >
        <div className="flex items-baseline justify-between gap-2.5 py-0.5 text-[0.79rem] text-muted-foreground">
          <span>{tRow('foodTotal')}</span>
          <span className="font-mono text-foreground/85">
            {formatMoney(order.subtotal, { locale })}
          </span>
        </div>
        {showDeliveryRow && (
          <div className="flex items-baseline justify-between gap-2.5 py-0.5 text-[0.79rem] text-muted-foreground">
            <span>{tRow('deliveryFee')}</span>
            <span>{deliveryValue}</span>
          </div>
        )}
        <div className="mt-[5px] flex items-baseline justify-between gap-2.5 border-t border-border/70 pt-[7px]">
          <span className="text-[0.88rem] font-semibold text-foreground">
            {feePending ? tRow('totalExclDelivery') : tRow('total')}
          </span>
          <span
            className={cn(
              'font-mono text-[1.38rem] leading-[1.1] font-[650] tracking-[-0.025em]',
              feePending ? 'text-warning' : 'text-foreground'
            )}
          >
            {formatMoney(order.total, { locale })}
          </span>
        </div>
        <div className="mt-[9px] flex justify-end">
          {paymentStatus === PAYMENT_STATUS.PAID ? (
            <p className="flex items-center gap-1.5 text-[0.79rem] font-medium text-success">
              <span
                aria-hidden="true"
                className="size-1.5 rounded-full bg-success"
              />
              {order.paymentMethod
                ? `${tRow('paymentStatus.paid')} · ${tRow(`paymentMethod.${order.paymentMethod}`)}`
                : tRow('paymentStatus.paid')}
            </p>
          ) : (
            <p className="flex items-center gap-1.5 text-[0.79rem] font-semibold text-warning">
              <span
                aria-hidden="true"
                className="size-1.5 rounded-full bg-warning"
              />
              {tRow('paymentStatus.unpaid')}
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
