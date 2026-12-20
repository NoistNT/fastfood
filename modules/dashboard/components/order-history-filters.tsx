'use client';

import type { OrderHistoryDriverOption, OrderHistoryFilters } from '@/modules/orders/history';
import type { OrderSource, OrderStatus, PaymentStatus } from '@/modules/orders/types';

import { useId } from 'react';
import { useTranslations } from 'next-intl';

import { Input } from '@/modules/core/ui/input';
import { Select } from '@/modules/core/ui/select';
import { ORDER_SOURCE, ORDER_STATUS, PAYMENT_STATUS } from '@/modules/orders/types';

const inputLabelClass = 'flex flex-col gap-1 text-xs text-muted-foreground';

/** Date-range validation shared by desktop filters and the mobile sheet. */
export function isInvalidDateRange(filters: Pick<OrderHistoryFilters, 'from' | 'to'>): boolean {
  return Boolean(filters.from && filters.to && filters.from > filters.to);
}

interface OrderHistoryFilterSelectsProps {
  draft: OrderHistoryFilters;
  drivers: OrderHistoryDriverOption[];
  fullWidth?: boolean;
  patchDraft: (patch: Partial<OrderHistoryFilters>) => void;
}

export function OrderHistoryFilterSelects({
  draft,
  drivers,
  fullWidth = false,
  patchDraft,
}: OrderHistoryFilterSelectsProps) {
  const t = useTranslations('Features.dashboard.orderHistory');
  const tRow = useTranslations('Features.dashboard.table.row');
  const selectClassName = fullWidth ? 'w-full' : undefined;

  return (
    <>
      <Select
        value={draft.status ?? ''}
        onChange={(event) =>
          patchDraft({ status: (event.target.value || undefined) as OrderStatus | undefined })
        }
        aria-label={t('statusFilter')}
        className={selectClassName}
      >
        <option value="">{t('allStatuses')}</option>
        {Object.values(ORDER_STATUS).map((status) => (
          <option
            key={status}
            value={status}
          >
            {tRow(`status.${status}`)}
          </option>
        ))}
      </Select>
      <Select
        value={draft.source ?? ''}
        onChange={(event) =>
          patchDraft({ source: (event.target.value || undefined) as OrderSource | undefined })
        }
        aria-label={t('sourceFilter')}
        className={selectClassName}
      >
        <option value="">{t('allSources')}</option>
        {Object.values(ORDER_SOURCE).map((source) => (
          <option
            key={source}
            value={source}
          >
            {tRow(`source.${source}`)}
          </option>
        ))}
      </Select>
      <Select
        value={draft.paymentStatus ?? ''}
        onChange={(event) =>
          patchDraft({
            paymentStatus: (event.target.value || undefined) as PaymentStatus | undefined,
          })
        }
        aria-label={t('paymentFilter')}
        className={selectClassName}
      >
        <option value="">{t('allPayments')}</option>
        {Object.values(PAYMENT_STATUS).map((status) => (
          <option
            key={status}
            value={status}
          >
            {tRow(`paymentStatus.${status}`)}
          </option>
        ))}
      </Select>
      <Select
        value={draft.driverId ?? ''}
        onChange={(event) => patchDraft({ driverId: event.target.value || undefined })}
        aria-label={t('driverFilter')}
        className={selectClassName}
      >
        <option value="">{t('allDrivers')}</option>
        {drivers.map((driver) => (
          <option
            key={driver.id}
            value={driver.id}
          >
            {driver.name}
          </option>
        ))}
      </Select>
    </>
  );
}

interface OrderHistoryDateInputsProps {
  draft: OrderHistoryFilters;
  patchDraft: (patch: Partial<OrderHistoryFilters>) => void;
}

export function OrderHistoryDateInputs({ draft, patchDraft }: OrderHistoryDateInputsProps) {
  const t = useTranslations('Features.dashboard.orderHistory');
  const invalid = isInvalidDateRange(draft);
  const errorId = useId();

  return (
    <>
      <label className={inputLabelClass}>
        <span>{t('from')}</span>
        <Input
          type="date"
          value={draft.from ?? ''}
          aria-invalid={invalid || undefined}
          aria-describedby={invalid ? errorId : undefined}
          onChange={(event) => patchDraft({ from: event.target.value || undefined })}
        />
      </label>
      <label className={inputLabelClass}>
        <span>{t('to')}</span>
        <Input
          type="date"
          value={draft.to ?? ''}
          aria-invalid={invalid || undefined}
          aria-describedby={invalid ? errorId : undefined}
          onChange={(event) => patchDraft({ to: event.target.value || undefined })}
        />
      </label>
      {invalid && (
        <p
          id={errorId}
          role="alert"
          className="col-span-full text-xs text-destructive"
        >
          {t('dateRangeInvalid')}
        </p>
      )}
    </>
  );
}
