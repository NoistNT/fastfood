'use client';

import type { ReactNode } from 'react';

import { useLocale, useTranslations } from 'next-intl';

import { formatMoney } from '@/lib/money';

interface OrderMoneySummaryProps {
  subtotal: string;
  deliveryFee: string | null;
  total: string;
  actions?: ReactNode;
  showDelivery?: boolean;
  deliveryFeePending?: boolean;
}

/** Shared total + Food/Delivery breakdown with matching scale across board and details. */
export function OrderMoneySummary({
  subtotal,
  deliveryFee,
  total,
  actions,
  showDelivery = true,
  deliveryFeePending = true,
}: OrderMoneySummaryProps) {
  const t = useTranslations('Features.dashboard.table.row');
  const locale = useLocale();

  return (
    <div
      data-slot="order-money"
      className="min-w-0 flex-1"
    >
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
        <div className="min-w-0">
          <p className="text-[11px] text-muted-foreground">{t('total')}</p>
          <p className="font-mono text-xl font-semibold leading-tight">
            {formatMoney(total, { locale })}
          </p>
          <p className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] text-muted-foreground">
            <span>
              {t('foodTotal')}{' '}
              <span className="font-mono">{formatMoney(subtotal, { locale })}</span>
            </span>
            {showDelivery && (
              <span>
                {t('deliveryFee')}{' '}
                {deliveryFee !== null ? (
                  <span className="font-mono">{formatMoney(deliveryFee, { locale })}</span>
                ) : deliveryFeePending ? (
                  t('deliveryFeePending')
                ) : (
                  '—'
                )}
              </span>
            )}
          </p>
        </div>
        {actions}
      </div>
    </div>
  );
}
