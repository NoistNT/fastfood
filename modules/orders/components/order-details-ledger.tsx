'use client';

import type { OrderDetailsData } from '@/modules/orders/types';

import { useLocale, useTranslations } from 'next-intl';
import { Pencil } from 'lucide-react';

import { formatMoney } from '@/lib/money';
import { cn } from '@/lib/utils';
import { DETAIL_SECTION_HEADING_CLASS } from '@/modules/orders/components/order-details-handoff';
import { isDeliveryFeePending } from '@/modules/orders/helpers';
import { ORDER_TYPE, PAYMENT_STATUS } from '@/modules/orders/types';

interface OrderItemLine {
  id: number;
  name: string;
  quantity: number;
  unitPrice: string;
  subtotal: string;
}

interface OrderDetailsLedgerProps {
  order: OrderDetailsData;
  feePendingActionable: boolean;
  onFeePendingFocus?: () => void;
  items: OrderItemLine[];
}

/** Receipt surface: item rows, kitchen notes, dashed divider, Food/Delivery/Total math, and the dot payment line. */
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
      <span className="font-mono text-xs">{formatMoney(order.deliveryFee, { locale })}</span>
    ) : feePending && feePendingActionable ? (
      <button
        type="button"
        data-slot="inline-link"
        onClick={onFeePendingFocus}
        className="text-xs font-medium text-warning underline decoration-dotted underline-offset-2"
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
      className="min-w-0 px-4 pt-3 pb-3.5 sm:px-5 sm:pt-4 sm:pb-4"
    >
      <div className="flex items-center justify-between gap-2">
        <h3 className={DETAIL_SECTION_HEADING_CLASS}>{t('items')}</h3>
        <span className="font-mono text-xs font-semibold tracking-normal text-muted-foreground">
          {t('unitsCount', { count: unitCount })}
        </span>
      </div>
      <ul className="mt-2">
        {items.map(({ id, name, quantity, unitPrice, subtotal }) => (
          <li
            key={id}
            className="flex min-w-0 items-start justify-between gap-2.5 py-1.5 text-xs"
          >
            <div className="min-w-0">
              <p className="flex min-w-0 items-baseline gap-2">
                <span className="w-7 flex-none font-mono text-xs font-medium text-muted-foreground">
                  {quantity}×
                </span>
                <span className="min-w-0 break-words">{name}</span>
              </p>
              <p className="mt-0.5 pl-9 text-xs text-muted-foreground">
                <span className="font-mono">{formatMoney(unitPrice, { locale })}</span> {t('each')}
              </p>
            </div>
            <span className="shrink-0 font-mono text-xs">{formatMoney(subtotal, { locale })}</span>
          </li>
        ))}
      </ul>

      {order.notes && (
        <div className="mt-2 rounded-sm border-l-[3px] border-warm-gray bg-muted px-3 py-2">
          <p className="mb-0.5 flex items-center gap-1.5 text-xs font-semibold text-foreground">
            <Pencil
              className="size-3 shrink-0 text-muted-foreground"
              aria-hidden="true"
            />
            {t('notes')}
          </p>
          <p className="text-xs leading-snug break-words text-foreground">{order.notes}</p>
        </div>
      )}

      <div
        data-slot="order-money"
        className="mt-3 border-t border-dashed border-border pt-2.5"
      >
        <div className="flex items-baseline justify-between gap-2.5 py-0.5 text-xs text-muted-foreground">
          <span>{tRow('foodTotal')}</span>
          <span className="font-mono text-foreground/85">
            {formatMoney(order.subtotal, { locale })}
          </span>
        </div>
        {showDeliveryRow && (
          <div className="flex items-baseline justify-between gap-2.5 py-0.5 text-xs text-muted-foreground">
            <span>{tRow('deliveryFee')}</span>
            <span>{deliveryValue}</span>
          </div>
        )}
        <div className="mt-1.5 flex items-baseline justify-between gap-2.5 border-t border-border/70 pt-2">
          <span className="text-xs font-semibold text-foreground">
            {feePending ? tRow('totalExclDelivery') : tRow('total')}
          </span>
          <span
            className={cn(
              'font-mono text-2xl leading-none font-extrabold tracking-tight',
              feePending ? 'text-warning' : 'text-foreground'
            )}
          >
            {formatMoney(order.total, { locale })}
          </span>
        </div>
        <div className="mt-1 flex justify-end">
          {paymentStatus === PAYMENT_STATUS.PAID ? (
            <p className="flex items-center gap-1.5 text-xs font-medium text-success">
              <span
                aria-hidden="true"
                className="size-1.5 rounded-full bg-success"
              />
              {order.paymentMethod
                ? t('paidBy', { method: tRow(`paymentMethod.${order.paymentMethod}`) })
                : tRow('paymentStatus.paid')}
            </p>
          ) : (
            <p className="flex items-center gap-1.5 text-xs font-semibold text-warning">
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
