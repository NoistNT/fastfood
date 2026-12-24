'use client';

import type { DeliveryDriverOption } from '@/modules/orders/queries';
import type { OrderDetailsData } from '@/modules/orders/types';

import { useTranslations } from 'next-intl';
import { Check, Loader2 } from 'lucide-react';

import { Button } from '@/modules/core/ui/button';
import { Input } from '@/modules/core/ui/input';
import { Select } from '@/modules/core/ui/select';
import { DETAIL_SECTION_HEADING_CLASS } from '@/modules/orders/components/order-details-handoff';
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
  required?: 'requiredForNextStep' | 'requiredToComplete';
}) {
  const t = useTranslations('Features.dashboard.details');
  return (
    <div className="mb-1 flex items-center justify-between gap-1.5">
      <label
        htmlFor={htmlFor}
        className="text-xs font-medium"
      >
        {label}
      </label>
      {required && <span className="text-xs font-semibold text-destructive">{t(required)}</span>}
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
  onRevert: () => void;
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
  onRevert,
}: OrderDetailsDeliverySetupProps) {
  const t = useTranslations('Features.dashboard.details');
  // Hints are early attention cues, not transition blockers (see GLOSSARY).
  const attention = getOrderAttention(order);
  const anyDirty = fee.dirty || driver.dirty;
  const showSaved = saved && !anyDirty;

  return (
    <section
      aria-label={t('deliverySetup')}
      className="min-w-0"
    >
      <div className="flex items-center justify-between gap-2">
        <h3 className={DETAIL_SECTION_HEADING_CLASS}>{t('deliverySetup')}</h3>
        {showSaved && (
          <p
            role="status"
            className="flex items-center gap-1 text-xs font-medium text-success"
          >
            <Check
              className="size-3"
              aria-hidden="true"
            />
            {t('saved')}
          </p>
        )}
      </div>

      <div className="mt-2 space-y-2">
        <div>
          <SetupFieldLabel
            htmlFor={DETAIL_FEE_ID}
            label={t('deliveryFee')}
            required={feeBlocksNextStep ? 'requiredForNextStep' : undefined}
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
            className={`scroll-mb-36 h-8 rounded-sm border-input bg-card px-2.5 font-mono text-xs md:text-xs dark:bg-card ${fee.dirty && !fee.error ? 'border-primary' : ''}`}
          />
          {fee.error && (
            <p
              id="detail-delivery-fee-error"
              role="alert"
              className="mt-1 text-xs text-destructive"
            >
              {fee.error}
            </p>
          )}
        </div>

        <div>
          <SetupFieldLabel
            htmlFor={DETAIL_DRIVER_ID}
            label={t('deliveryDriver')}
            required={driverBlocksNextStep ? 'requiredToComplete' : undefined}
          />
          <Select
            id={DETAIL_DRIVER_ID}
            value={driver.value}
            onChange={(event) => driver.onChange(event.target.value)}
            disabled={saving}
            className={`h-8 w-full min-w-0 rounded-sm border-input bg-card px-2.5 text-xs dark:bg-card ${driver.dirty ? 'border-primary' : ''}`}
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

      <div className="mt-2.5 flex flex-wrap items-center gap-2.5">
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={onSave}
          disabled={!anyDirty || Boolean(fee.error) || saving}
          className="bg-card px-2.5 text-xs [&_svg]:size-3.5"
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
          <>
            <span className="text-xs font-medium text-link">{t('unsavedChanges')}</span>
            <Button
              type="button"
              variant="link"
              size="sm"
              onClick={onRevert}
              disabled={saving}
              className="h-auto px-0 text-xs"
            >
              {t('revert')}
            </Button>
          </>
        )}
      </div>

      {showAttentionHints && attention.missingFee && (
        <p
          role="status"
          className="mt-2 text-xs text-muted-foreground"
        >
          {t('deliveryFeeHint')}
        </p>
      )}
      {showAttentionHints && !attention.missingFee && attention.missingDriver && (
        <p
          role="status"
          className="mt-2 text-xs text-muted-foreground"
        >
          {t('deliveryDriverHint')}
        </p>
      )}
    </section>
  );
}
