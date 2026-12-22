'use client';

import type { ReactNode } from 'react';

import { useLocale, useTranslations } from 'next-intl';

import { formatMoney } from '@/lib/money';

interface OrderMoneySummaryProps {
  subtotal: string;
  deliveryFee: string | null;
  total: string;
  actions?: ReactNode;
  showDelivery: boolean;
  feePending: boolean;
}

/** Shared total + Food/Delivery breakdown with matching scale across board and details. */
export function OrderMoneySummary({
  subtotal,
  deliveryFee,
  total,
  actions,
  showDelivery,
  feePending,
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
          <p className="text-xs text-muted-foreground">
            {feePending ? t('totalExclDelivery') : t('total')}
          </p>
          <p className="font-mono text-[22px] font-semibold leading-[1.15] tracking-[-0.02em]">
            {formatMoney(total, { locale })}
          </p>
          {showDelivery && (
            <p className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs text-muted-foreground">
              {!feePending && (
                <span>
                  {t('foodTotal')}{' '}
                  <span className="font-mono">{formatMoney(subtotal, { locale })}</span>
                </span>
              )}
              <span className={feePending ? 'text-warning' : undefined}>
                {t('deliveryFee')}{' '}
                {deliveryFee !== null ? (
                  <span className="font-mono">{formatMoney(deliveryFee, { locale })}</span>
                ) : feePending ? (
                  t('deliveryFeePending')
                ) : (
                  '—'
                )}
              </span>
            </p>
          )}
        </div>
        {actions}
      </div>
    </div>
  );
}
