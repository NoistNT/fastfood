'use client';

import type { DeliveryDriverOption } from '@/modules/orders/queries';
import type { OrderDetailsData } from '@/modules/orders/types';

import { useTranslations } from 'next-intl';
import { Loader2 } from 'lucide-react';

import { Button } from '@/modules/core/ui/button';
import { Input } from '@/modules/core/ui/input';
import { Select } from '@/modules/core/ui/select';
import { getOrderAttention } from '@/modules/orders/requirements';

interface OrderDetailsDeliveryControlsProps {
  order: OrderDetailsData;
  drivers: DeliveryDriverOption[];
  feeInput: string;
  onFeeInputChange: (value: string) => void;
  onSaveFee: () => void;
  onDriverChange: (driverId: string) => void;
  isFeeSaving: boolean;
  isDriverSaving: boolean;
}

export function OrderDetailsDeliveryControls({
  order,
  drivers,
  feeInput,
  onFeeInputChange,
  onSaveFee,
  onDriverChange,
  isFeeSaving,
  isDriverSaving,
}: OrderDetailsDeliveryControlsProps) {
  const t = useTranslations('Features.dashboard.details');
  // Hints are early attention cues, not transition blockers (see GLOSSARY).
  const attention = getOrderAttention(order);

  return (
    <div className="space-y-3 rounded-xl border p-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <label
            htmlFor="detail-delivery-fee"
            className="text-xs font-medium"
          >
            {t('deliveryFee')}
          </label>
          <div className="flex gap-2">
            <Input
              id="detail-delivery-fee"
              inputMode="decimal"
              value={feeInput}
              onChange={(event) => onFeeInputChange(event.target.value)}
              placeholder={t('feePlaceholder')}
              disabled={isFeeSaving}
            />
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={onSaveFee}
              disabled={isFeeSaving}
            >
              {isFeeSaving && (
                <Loader2
                  className="size-3.5 animate-spin"
                  aria-hidden="true"
                />
              )}
              {isFeeSaving ? t('savingFee') : t('saveFee')}
            </Button>
          </div>
        </div>
        <div className="space-y-1.5">
          <label
            htmlFor="detail-delivery-driver"
            className="text-xs font-medium"
          >
            {t('deliveryDriver')}
          </label>
          <Select
            id="detail-delivery-driver"
            value={order.deliveredBy?.id ?? ''}
            onChange={(event) => onDriverChange(event.target.value)}
            disabled={isDriverSaving}
            className="w-full"
          >
            <option value="">{t('unassignedDriver')}</option>
            {drivers.map((driver) => (
              <option
                key={driver.id}
                value={driver.id}
              >
                {driver.name}
              </option>
            ))}
          </Select>
        </div>
      </div>
      {attention.missingFee && (
        <p
          role="status"
          className="text-xs text-warning"
        >
          {t('deliveryFeeHint')}
        </p>
      )}
      {!attention.missingFee && attention.missingDriver && (
        <p
          role="status"
          className="text-xs text-warning"
        >
          {t('deliveryDriverHint')}
        </p>
      )}
    </div>
  );
}
