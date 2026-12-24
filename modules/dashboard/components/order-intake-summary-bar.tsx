'use client';

import type { OrderIntakeFormValues } from '@/modules/dashboard/intake-schema';

import { useLocale, useTranslations } from 'next-intl';
import { Loader2 } from 'lucide-react';

import { formatMoney } from '@/lib/money';
import { Button } from '@/modules/core/ui/button';
import { isDeliveryOrder } from '@/modules/orders/intake-contract';

interface OrderIntakeSummaryBarProps {
  estimatedTotal: string;
  estimatedSubtotal: string;
  estimatedDeliveryFee: string;
  hasValidDeliveryFee: boolean;
  hasDeliveryFeeInput: boolean;
  orderType: OrderIntakeFormValues['orderType'];
  isSaving: boolean;
  hasProducts: boolean;
  hasItems: boolean;
}

export function OrderIntakeSummaryBar({
  estimatedTotal,
  estimatedSubtotal,
  estimatedDeliveryFee,
  hasValidDeliveryFee,
  hasDeliveryFeeInput,
  orderType,
  isSaving,
  hasProducts,
  hasItems,
}: OrderIntakeSummaryBarProps) {
  const t = useTranslations('Features.dashboard.intake');
  const locale = useLocale();
  const isDelivery = isDeliveryOrder(orderType);
  const feePending = isDelivery && !hasValidDeliveryFee;
  const feeValue = feePending
    ? hasDeliveryFeeInput
      ? t('deliveryFeeInvalidShort')
      : t('deliveryFeePending')
    : formatMoney(estimatedDeliveryFee, { locale });

  const submitButton = (
    <div className="grid w-full sm:w-auto">
      <Button
        type="submit"
        variant={hasItems ? 'default' : 'outline'}
        disabled={isSaving || !hasProducts}
      >
        {isSaving && (
          <Loader2
            className="mr-1.5 size-4 animate-spin"
            aria-hidden="true"
          />
        )}
        {isSaving ? t('submitting') : t('submit')}
      </Button>
    </div>
  );

  return (
    <div className="border-t border-border bg-card px-0 py-3 sm:py-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0 flex-1 space-y-1">
          {isDelivery && (
            <div className="flex flex-wrap items-baseline justify-between gap-x-4 text-xs text-muted-foreground">
              <span>
                {t('foodSubtotal')}{' '}
                <span className="font-mono text-foreground">
                  {formatMoney(estimatedSubtotal, { locale })}
                </span>
              </span>
              <span className={feePending ? 'text-warning' : undefined}>
                {t('deliveryFeeShort')}{' '}
                <span className={feePending ? undefined : 'font-mono'}>{feeValue}</span>
              </span>
            </div>
          )}
          <div className="flex items-baseline justify-between gap-4">
            <span className="text-xs text-muted-foreground">
              {feePending ? t('totalExclDelivery') : isDelivery ? t('total') : t('estimatedTotal')}
            </span>
            <span
              className={`font-mono text-xl font-semibold leading-tight ${
                hasItems ? '' : 'text-muted-foreground'
              }`}
            >
              {hasItems ? formatMoney(estimatedTotal, { locale }) : '—'}
            </span>
          </div>
        </div>
        {submitButton}
      </div>
    </div>
  );
}
