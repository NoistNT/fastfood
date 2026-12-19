'use client';

import type { CustomerRecord } from '@/modules/customers/customers';
import type { OrderIntakeFormValues } from '@/modules/dashboard/intake-schema';
import type { UseFormReturn } from 'react-hook-form';

import { useTranslations } from 'next-intl';

import { FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/modules/core/ui/form';
import { Input } from '@/modules/core/ui/input';

const radioLabelClass = 'flex items-center gap-2 text-sm';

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
      <div className="space-y-6">
        <fieldset className="space-y-3 rounded-md border p-4">
          <legend className="px-1 text-sm font-medium">{t('delivery')}</legend>
          <FormField
            control={form.control}
            name="orderType"
            render={({ field }) => (
              <FormItem>
                <FormControl>
                  <div className="flex gap-4">
                    <label className={radioLabelClass}>
                      <input
                        type="radio"
                        name={field.name}
                        value="pickup"
                        checked={field.value === 'pickup'}
                        onChange={() => field.onChange('pickup')}
                        className="accent-primary"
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
                          if (selectedCustomer) {
                            form.setValue('deliveryAddress', selectedCustomer.address ?? '', {
                              shouldValidate: true,
                            });
                          }
                        }}
                        className="accent-primary"
                      />
                      {t('delivery')}
                    </label>
                  </div>
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          {orderType === 'delivery' && (
            <div className="space-y-3">
              <FormField
                control={form.control}
                name="deliveryAddress"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel htmlFor="intake-address">{t('address')}</FormLabel>
                    <FormControl>
                      <Input
                        id="intake-address"
                        placeholder={t('addressPlaceholder')}
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="deliveryFee"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel htmlFor="intake-delivery-fee">{t('deliveryFee')}</FormLabel>
                    <FormControl>
                      <Input
                        id="intake-delivery-fee"
                        inputMode="decimal"
                        placeholder={t('deliveryFeePlaceholder')}
                        {...field}
                      />
                    </FormControl>
                    <p className="text-xs text-muted-foreground">{t('deliveryFeeHint')}</p>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
          )}
        </fieldset>

        <fieldset className="space-y-3 rounded-md border p-4">
          <legend className="px-1 text-sm font-medium">{t('payment')}</legend>
          <FormField
            control={form.control}
            name="paymentMethod"
            render={({ field }) => (
              <FormItem>
                <FormControl>
                  <div className="flex gap-4">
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
                          className="accent-primary"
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
                  <div className="flex gap-4">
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
                          className="accent-primary"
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
      <fieldset className="space-y-3 rounded-md border p-4">
        <legend className="px-1 text-sm font-medium">{t('source')}</legend>
        <FormField
          control={form.control}
          name="source"
          render={({ field }) => (
            <FormItem>
              <FormControl>
                <div className="flex flex-wrap gap-4">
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
                        className="accent-primary"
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

      <fieldset className="space-y-3 rounded-md border p-4">
        <legend className="px-1 text-sm font-medium">{t('notes')}</legend>
        <FormField
          control={form.control}
          name="notes"
          render={({ field }) => (
            <FormItem>
              <FormControl>
                <Input
                  id="intake-notes"
                  placeholder={t('notesPlaceholder')}
                  aria-label={t('notes')}
                  {...field}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
      </fieldset>
    </>
  );
}
