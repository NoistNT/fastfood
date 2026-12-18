'use client';

import type { ReactNode } from 'react';

import { Truck, Utensils, Wallet } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { formatMoney } from '@/lib/money';

interface OrderMoneySummaryProps {
  subtotal: string;
  deliveryFee: string | null;
  total: string;
  actions?: ReactNode;
}

/** Shared total + Food/Delivery breakdown with matching icons across board and details. */
export function OrderMoneySummary({
  subtotal,
  deliveryFee,
  total,
  actions,
}: OrderMoneySummaryProps) {
  const t = useTranslations('Features.dashboard.table.row');

  return (
    <div
      data-slot="order-money"
      className="min-w-0 flex-1"
    >
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <div className="min-w-0">
          <p className="flex items-center gap-1 text-[10px] uppercase tracking-wide text-muted-foreground">
            <Wallet
              className="size-3"
              aria-hidden="true"
            />
            {t('total')}
          </p>
          <p className="font-mono text-base font-semibold">{formatMoney(total)}</p>
        </div>
        {actions}
      </div>
      <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] text-muted-foreground">
        <span className="inline-flex items-center gap-1 whitespace-nowrap">
          <Utensils
            className="size-3"
            aria-hidden="true"
          />
          {t('foodTotal')} <span className="font-mono">{formatMoney(subtotal)}</span>
        </span>
        <span aria-hidden="true">·</span>
        <span className="inline-flex items-center gap-1 whitespace-nowrap">
          <Truck
            className="size-3"
            aria-hidden="true"
          />
          {t('deliveryFee')}{' '}
          {deliveryFee !== null ? (
            <span className="font-mono">{formatMoney(deliveryFee)}</span>
          ) : (
            t('deliveryFeePending')
          )}
        </span>
      </div>
    </div>
  );
}
