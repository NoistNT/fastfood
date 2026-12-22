'use client';

import type { DeliveryDriverOption } from '@/modules/orders/queries';
import type { OrderDetailsData } from '@/modules/orders/types';

import { useTranslations } from 'next-intl';
import { Check, Loader2 } from 'lucide-react';

import { Button } from '@/modules/core/ui/button';
import { Input } from '@/modules/core/ui/input';
import { Select } from '@/modules/core/ui/select';
import {
  HANDOFF_RAIL_CLASS,
  HANDOFF_RAIL_HEADING_CLASS,
} from '@/modules/orders/components/order-details-handoff';
import { getOrderAttention } from '@/modules/orders/requirements';

export const DETAIL_FEE_ID = 'detail-delivery-fee';
export const DETAIL_DRIVER_ID = 'detail-delivery-driver';

function SetupFieldLabel({
  htmlFor,
  label,
  required,
}: {
  htmlFor: string;
  label: string;
  required?: boolean;
}) {
  const t = useTranslations('Features.dashboard.details');
  return (
    <div className="flex items-center justify-between gap-2">
      <label
        htmlFor={htmlFor}
        className="text-xs font-medium"
      >
        {label}
      </label>
      {required && (
        <span className="text-xs font-semibold text-warning">{t('requiredForNextStep')}</span>
      )}
    </div>
  );
}

interface OrderDetailsFeeField {
  input: string;
  error?: string;
  dirty: boolean;
  onChange: (value: string) => void;
}

interface OrderDetailsDriverField {
  value: string;
  dirty: boolean;
  onChange: (driverId: string) => void;
}

interface OrderDetailsDeliverySetupProps {
  order: OrderDetailsData;
  drivers: DeliveryDriverOption[];
  fee: OrderDetailsFeeField;
  driver: OrderDetailsDriverField;
  feeBlocksNextStep: boolean;
  driverBlocksNextStep: boolean;
  showAttentionHints: boolean;
  saved: boolean;
  saving: boolean;
  onSave: () => void;
}

/** Stacked delivery fee/driver fields with one dirty-aware save, shared Saved status, and early attention hints. */
export function OrderDetailsDeliverySetup({
  order,
  drivers,
  fee,
  driver,
  feeBlocksNextStep,
  driverBlocksNextStep,
  showAttentionHints,
  saved,
  saving,
  onSave,
}: OrderDetailsDeliverySetupProps) {
  const t = useTranslations('Features.dashboard.details');
  // Hints are early attention cues, not transition blockers (see GLOSSARY).
  const attention = getOrderAttention(order);
  const anyDirty = fee.dirty || driver.dirty;
  const showSaved = saved && !anyDirty;

  return (
    <section
      aria-label={t('deliverySetup')}
      className={HANDOFF_RAIL_CLASS}
    >
      <h3 className={HANDOFF_RAIL_HEADING_CLASS}>{t('deliverySetup')}</h3>

      <div className="mt-3 space-y-3">
        <div className="space-y-1.5">
          <SetupFieldLabel
            htmlFor={DETAIL_FEE_ID}
            label={t('deliveryFee')}
            required={feeBlocksNextStep}
          />
          <Input
            id={DETAIL_FEE_ID}
            inputMode="decimal"
            value={fee.input}
            onChange={(event) => fee.onChange(event.target.value)}
            placeholder={t('feePlaceholder')}
            disabled={saving}
            aria-invalid={Boolean(fee.error)}
            aria-describedby={fee.error ? 'detail-delivery-fee-error' : undefined}
            className="scroll-mb-36 font-mono"
          />
          {fee.error && (
            <p
              id="detail-delivery-fee-error"
              role="alert"
              className="text-xs text-destructive"
            >
              {fee.error}
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <SetupFieldLabel
            htmlFor={DETAIL_DRIVER_ID}
            label={t('deliveryDriver')}
            required={driverBlocksNextStep}
          />
          <Select
            id={DETAIL_DRIVER_ID}
            value={driver.value}
            onChange={(event) => driver.onChange(event.target.value)}
            disabled={saving}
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
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={onSave}
          disabled={!anyDirty || Boolean(fee.error) || saving}
          className="[&_svg]:size-3.5"
        >
          {saving && (
            <Loader2
              className="animate-spin"
              aria-hidden="true"
            />
          )}
          {saving ? t('savingDeliveryDetails') : t('saveDeliveryDetails')}
        </Button>
        {anyDirty && (
          <span className="text-xs font-medium text-warning">{t('unsavedChanges')}</span>
        )}
        {showSaved && (
          <p
            role="status"
            className="flex items-center gap-1 text-xs font-medium text-success"
          >
            <Check
              className="size-3.5"
              aria-hidden="true"
            />
            {t('saved')}
          </p>
        )}
      </div>

      {showAttentionHints && attention.missingFee && (
        <p
          role="status"
          className="mt-2 text-xs text-warning"
        >
          {t('deliveryFeeHint')}
        </p>
      )}
      {showAttentionHints && !attention.missingFee && attention.missingDriver && (
        <p
          role="status"
          className="mt-2 text-xs text-warning"
        >
          {t('deliveryDriverHint')}
        </p>
      )}
    </section>
  );
}
