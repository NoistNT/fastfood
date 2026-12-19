'use client';

import type { DeliveryDriverOption } from '@/modules/orders/queries';
import type { OrderDetailsData } from '@/modules/orders/types';

import { useTranslations } from 'next-intl';
import { Loader2 } from 'lucide-react';

import { Button } from '@/modules/core/ui/button';
import { Input } from '@/modules/core/ui/input';
import { Select } from '@/modules/core/ui/select';
import { getOrderAttention } from '@/modules/orders/requirements';

interface OrderDetailsFeeControl {
  input: string;
  error?: string;
  dirty: boolean;
  saved: boolean;
  saving: boolean;
  onChange: (value: string) => void;
  onSave: () => void;
}

interface OrderDetailsDriverControl {
  value: string;
  dirty: boolean;
  saved: boolean;
  saving: boolean;
  onChange: (driverId: string) => void;
  onSave: () => void;
}

interface OrderDetailsDeliveryControlsProps {
  order: OrderDetailsData;
  drivers: DeliveryDriverOption[];
  fee: OrderDetailsFeeControl;
  driver: OrderDetailsDriverControl;
  showAttentionHints: boolean;
}

export function OrderDetailsDeliveryControls({
  order,
  drivers,
  fee,
  driver,
  showAttentionHints,
}: OrderDetailsDeliveryControlsProps) {
  const t = useTranslations('Features.dashboard.details');
  // Hints are early attention cues, not transition blockers (see GLOSSARY).
  const attention = getOrderAttention(order);

  return (
    <div className="min-w-0 space-y-3 rounded-xl border p-3">
      <div className="grid min-w-0 gap-3 sm:grid-cols-2">
        <div className="min-w-0 space-y-1.5">
          <label
            htmlFor="detail-delivery-fee"
            className="text-xs font-medium"
          >
            {t('deliveryFee')}
          </label>
          <div className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
            <Input
              id="detail-delivery-fee"
              inputMode="decimal"
              value={fee.input}
              onChange={(event) => fee.onChange(event.target.value)}
              placeholder={t('feePlaceholder')}
              disabled={fee.saving}
              aria-invalid={Boolean(fee.error)}
              aria-describedby={fee.error ? 'detail-delivery-fee-error' : undefined}
              className="min-w-0 scroll-mb-36"
            />
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={fee.onSave}
              disabled={!fee.dirty || Boolean(fee.error) || fee.saving}
            >
              {fee.saving && (
                <Loader2
                  className="size-3.5 animate-spin"
                  aria-hidden="true"
                />
              )}
              {fee.saving ? t('savingFee') : t('saveFee')}
            </Button>
          </div>
          {fee.error && (
            <p
              id="detail-delivery-fee-error"
              role="alert"
              className="text-xs text-destructive"
            >
              {fee.error}
            </p>
          )}
          {fee.saved && !fee.dirty && (
            <p
              role="status"
              className="text-xs text-success"
            >
              {t('saved')}
            </p>
          )}
        </div>
        <div className="min-w-0 space-y-1.5">
          <label
            htmlFor="detail-delivery-driver"
            className="text-xs font-medium"
          >
            {t('deliveryDriver')}
          </label>
          <div className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
            <Select
              id="detail-delivery-driver"
              value={driver.value}
              onChange={(event) => driver.onChange(event.target.value)}
              disabled={driver.saving}
              className="w-full min-w-0"
            >
              <option value="">{t('unassignedDriver')}</option>
              {drivers.map((option) => (
                <option
                  key={option.id}
                  value={option.id}
                >
                  {option.name}
                </option>
              ))}
            </Select>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={driver.onSave}
              disabled={!driver.dirty || driver.saving}
            >
              {driver.saving && (
                <Loader2
                  className="size-3.5 animate-spin"
                  aria-hidden="true"
                />
              )}
              {driver.saving ? t('savingDriver') : t('saveDriver')}
            </Button>
          </div>
          {driver.saved && !driver.dirty && (
            <p
              role="status"
              className="text-xs text-success"
            >
              {t('saved')}
            </p>
          )}
        </div>
      </div>
      {showAttentionHints && attention.missingFee && (
        <p
          role="status"
          className="text-xs text-warning"
        >
          {t('deliveryFeeHint')}
        </p>
      )}
      {showAttentionHints && !attention.missingFee && attention.missingDriver && (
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
