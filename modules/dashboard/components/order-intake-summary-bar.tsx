'use client';

import type { OrderIntakeFormValues } from '@/modules/dashboard/intake-schema';

import { useLocale, useTranslations } from 'next-intl';
import { Loader2 } from 'lucide-react';

import { formatMoney } from '@/lib/money';
import { Button } from '@/modules/core/ui/button';
import { isDeliveryOrder } from '@/modules/orders/intake-contract';

interface OrderIntakeSummaryBarProps {
  variant: 'inline' | 'sticky';
  estimatedTotal: string;
  estimatedSubtotal: string;
  estimatedDeliveryFee: string;
  hasValidDeliveryFee: boolean;
  orderType: OrderIntakeFormValues['orderType'];
  isSaving: boolean;
  hasProducts: boolean;
}

export function OrderIntakeSummaryBar({
  variant,
  estimatedTotal,
  estimatedSubtotal,
  estimatedDeliveryFee,
  hasValidDeliveryFee,
  orderType,
  isSaving,
  hasProducts,
}: OrderIntakeSummaryBarProps) {
  const t = useTranslations('Features.dashboard.intake');
  const locale = useLocale();

  const submitButton = (
    <Button
      type="submit"
      disabled={isSaving || !hasProducts}
    >
      {isSaving && (
        <Loader2
          className="mr-2 h-4 w-4 animate-spin"
          aria-hidden="true"
        />
      )}
      {isSaving ? t('submitting') : t('submit')}
    </Button>
  );

  if (variant === 'sticky') {
    return (
      <div className="sticky bottom-0 z-20 -mx-4 flex min-w-0 items-center justify-between gap-3 border-t bg-card px-4 py-2.5 sm:-mx-6 sm:px-6">
        <div className="min-w-0">
          <p className="truncate text-xs text-muted-foreground">{t('estimatedTotal')}</p>
          <p className="truncate font-mono text-base font-semibold">
            {formatMoney(estimatedTotal, { locale })}
          </p>
        </div>
        {submitButton}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3 rounded-lg border bg-card p-4">
      <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
        <p className="text-sm font-medium">
          {t('estimatedTotal')}:{' '}
          <span className="font-mono text-base">{formatMoney(estimatedTotal, { locale })}</span>
        </p>
        <p className="text-xs text-muted-foreground">
          {t('foodSubtotal')}:{' '}
          <span className="font-mono">{formatMoney(estimatedSubtotal, { locale })}</span>
          {isDeliveryOrder(orderType) && (
            <>
              {' · '}
              {t('deliveryFeeShort')}:{' '}
              <span className="font-mono">
                {hasValidDeliveryFee
                  ? formatMoney(estimatedDeliveryFee, { locale })
                  : t('deliveryFeePending')}
              </span>
            </>
          )}
        </p>
      </div>
      <div className="grid w-full">{submitButton}</div>
    </div>
  );
}
