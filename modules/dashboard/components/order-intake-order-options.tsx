'use client';

import type { CustomerRecord } from '@/modules/customers/types';
import type { OrderIntakeFormValues } from '@/modules/dashboard/intake-schema';
import type { UseFormReturn } from 'react-hook-form';

import { useTranslations } from 'next-intl';

import {
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/modules/core/ui/form';
import { Input } from '@/modules/core/ui/input';
import { Textarea } from '@/modules/core/ui/textarea';
import { applyDeliveryAddressPrefill } from '@/modules/dashboard/intake-customer';
import { INTAKE_LIMITS, isDeliveryOrder } from '@/modules/orders/intake-contract';

const radioLabelClass = 'flex min-h-11 cursor-pointer items-center gap-2 rounded-md px-1 text-sm';

interface OrderIntakeOrderOptionsProps {
  form: UseFormReturn<OrderIntakeFormValues>;
  orderType: OrderIntakeFormValues['orderType'];
  selectedCustomer: CustomerRecord | null;
}

export function OrderIntakeOrderOptions({
  form,
  orderType,
  selectedCustomer,
}: OrderIntakeOrderOptionsProps) {
  const t = useTranslations('Features.dashboard.intake');

  return (
    <>
      <div className="min-w-0 space-y-6">
        <fieldset className="min-w-0 scroll-mb-24 space-y-3 rounded-md border p-4">
          <legend className="px-1 text-sm font-medium">{t('orderType')}</legend>
          <FormField
            control={form.control}
            name="orderType"
            render={({ field }) => (
              <FormItem>
                <FormControl>
                  <div className="flex flex-wrap gap-x-4">
                    <label className={radioLabelClass}>
                      <input
                        type="radio"
                        name={field.name}
                        value="pickup"
                        checked={field.value === 'pickup'}
                        onChange={() => field.onChange('pickup')}
                        className="size-4 accent-primary"
                      />
                      {t('pickup')}
                    </label>
                    <label className={radioLabelClass}>
                      <input
                        type="radio"
                        name={field.name}
                        value="delivery"
                        checked={field.value === 'delivery'}
                        onChange={() => {
                          field.onChange('delivery');
                          applyDeliveryAddressPrefill(form, 'delivery', selectedCustomer);
                        }}
                        className="size-4 accent-primary"
                      />
                      {t('delivery')}
                    </label>
                  </div>
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          {isDeliveryOrder(orderType) && (
            <div className="min-w-0 space-y-3">
              <FormField
                control={form.control}
                name="deliveryAddress"
                render={({ field }) => (
                  <FormItem className="min-w-0">
                    <div className="flex items-center gap-1">
                      <FormLabel htmlFor="intake-address">{t('address')}</FormLabel>
                      <span
                        className="text-xs text-destructive"
                        aria-hidden="true"
                      >
                        *
                      </span>
                      <span className="sr-only">({t('required')})</span>
                    </div>
                    <FormControl>
                      <Textarea
                        id="intake-address"
                        placeholder={t('addressPlaceholder')}
                        maxLength={INTAKE_LIMITS.longText}
                        aria-required="true"
                        className="scroll-mb-24"
                        {...field}
                      />
                    </FormControl>
                    <p className="text-right text-xs text-muted-foreground">
                      {t('characterCount', {
                        count: field.value?.length ?? 0,
                        max: INTAKE_LIMITS.longText,
                      })}
                    </p>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="deliveryFee"
                render={({ field }) => (
                  <FormItem className="min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <FormLabel htmlFor="intake-delivery-fee">{t('deliveryFee')}</FormLabel>
                      <span className="text-xs text-muted-foreground">({t('optional')})</span>
                    </div>
                    <FormControl>
                      <Input
                        id="intake-delivery-fee"
                        inputMode="decimal"
                        placeholder={t('deliveryFeePlaceholder')}
                        className="scroll-mb-24"
                        {...field}
                      />
                    </FormControl>
                    <FormDescription>{t('deliveryFeeHint')}</FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
          )}
        </fieldset>

        <fieldset className="min-w-0 scroll-mb-24 space-y-3 rounded-md border p-4">
          <legend className="px-1 text-sm font-medium">{t('payment')}</legend>
          <FormField
            control={form.control}
            name="paymentMethod"
            render={({ field }) => (
              <FormItem>
                <FormControl>
                  <div className="flex flex-wrap gap-x-4">
                    {(['cash', 'transfer'] as const).map((method) => (
                      <label
                        key={method}
                        className={radioLabelClass}
                      >
                        <input
                          type="radio"
                          name={field.name}
                          value={method}
                          checked={field.value === method}
                          onChange={() => field.onChange(method)}
                          className="size-4 accent-primary"
                        />
                        {t(method)}
                      </label>
                    ))}
                  </div>
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="paymentStatus"
            render={({ field }) => (
              <FormItem>
                <fieldset className="space-y-2">
                  <legend className="text-sm font-medium">{t('paymentStatus')}</legend>
                  <div className="flex flex-wrap gap-x-4">
                    {(['unpaid', 'paid'] as const).map((status) => (
                      <label
                        key={status}
                        className={radioLabelClass}
                      >
                        <input
                          type="radio"
                          name={field.name}
                          value={status}
                          checked={field.value === status}
                          onChange={() => field.onChange(status)}
                          className="size-4 accent-primary"
                        />
                        {t(status)}
                      </label>
                    ))}
                  </div>
                </fieldset>
                <FormMessage />
              </FormItem>
            )}
          />
        </fieldset>
      </div>
      <fieldset className="min-w-0 scroll-mb-24 space-y-3 rounded-md border p-4">
        <legend className="px-1 text-sm font-medium">{t('source')}</legend>
        <FormField
          control={form.control}
          name="source"
          render={({ field }) => (
            <FormItem>
              <FormControl>
                <div className="flex flex-wrap gap-x-4">
                  {(['phone', 'text', 'walk_in', 'other'] as const).map((sourceOption) => (
                    <label
                      key={sourceOption}
                      className={radioLabelClass}
                    >
                      <input
                        type="radio"
                        name={field.name}
                        value={sourceOption}
                        checked={field.value === sourceOption}
                        onChange={() => field.onChange(sourceOption)}
                        className="size-4 accent-primary"
                      />
                      {t(
                        sourceOption === 'phone'
                          ? 'sourcePhone'
                          : sourceOption === 'text'
                            ? 'sourceText'
                            : sourceOption === 'walk_in'
                              ? 'sourceWalkIn'
                              : 'sourceOther'
                      )}
                    </label>
                  ))}
                </div>
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
      </fieldset>

      <fieldset className="min-w-0 scroll-mb-24 space-y-3 rounded-md border p-4">
        <legend className="px-1 text-sm font-medium">
          {t('notes')}{' '}
          <span className="text-xs font-normal text-muted-foreground">({t('optional')})</span>
        </legend>
        <FormField
          control={form.control}
          name="notes"
          render={({ field }) => (
            <FormItem className="min-w-0">
              <FormControl>
                <Textarea
                  id="intake-notes"
                  placeholder={t('notesPlaceholder')}
                  aria-label={`${t('notes')} (${t('optional')})`}
                  maxLength={INTAKE_LIMITS.longText}
                  className="scroll-mb-24"
                  {...field}
                />
              </FormControl>
              <p className="text-right text-xs text-muted-foreground">
                {t('characterCount', {
                  count: field.value?.length ?? 0,
                  max: INTAKE_LIMITS.longText,
                })}
              </p>
              <FormMessage />
            </FormItem>
          )}
        />
      </fieldset>
    </>
  );
}
