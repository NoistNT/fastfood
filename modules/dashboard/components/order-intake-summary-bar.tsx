'use client';

import type { OrderIntakeFormValues } from '@/modules/dashboard/intake-schema';

import { useTranslations } from 'next-intl';
import { Loader2 } from 'lucide-react';

import { formatMoney } from '@/lib/money';
import { Button } from '@/modules/core/ui/button';

interface OrderIntakeSummaryBarProps {
  variant: 'inline' | 'sticky';
  estimatedTotal: number;
  estimatedSubtotal: number;
  estimatedDeliveryFee: number;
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

  return (
    <div
      className={
        variant === 'inline'
          ? 'flex flex-col gap-3 rounded-lg border bg-card/60 p-4 lg:sticky lg:top-0 z-10'
          : 'sticky bottom-0 z-20 -mx-4 flex flex-col gap-3 border-t bg-card/95 px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6'
      }
    >
      <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
        <p className="text-sm font-medium">
          {t('estimatedTotal')}:{' '}
          <span className="font-mono text-base">{formatMoney(estimatedTotal)}</span>
        </p>
        <p className="text-xs text-muted-foreground">
          {t('foodSubtotal')}: <span className="font-mono">{formatMoney(estimatedSubtotal)}</span>
          {orderType === 'delivery' && (
            <>
              {' · '}
              {t('deliveryFeeShort')}:{' '}
              <span className="font-mono">
                {hasValidDeliveryFee ? formatMoney(estimatedDeliveryFee) : t('deliveryFeePending')}
              </span>
            </>
          )}
        </p>
      </div>
      <div className="grid w-full">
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
      </div>
    </div>
  );
}
