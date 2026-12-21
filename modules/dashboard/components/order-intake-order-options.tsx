'use client';

import type { CustomerRecord } from '@/modules/customers/types';
import type { OrderIntakeFormValues } from '@/modules/dashboard/intake-schema';
import type { ReactNode } from 'react';
import type { UseFormReturn } from 'react-hook-form';

import { useTranslations } from 'next-intl';
import { useWatch } from 'react-hook-form';

import {
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/modules/core/ui/form';
import { Input } from '@/modules/core/ui/input';
import { IntakeCountedTextareaField } from '@/modules/dashboard/components/order-intake-counted-textarea-field';
import { applyDeliveryAddressPrefill } from '@/modules/dashboard/intake-customer';
import { isDeliveryOrder } from '@/modules/orders/intake-contract';
import { PAYMENT_STATUS } from '@/modules/orders/types';

interface OrderIntakeOrderOptionsProps {
  form: UseFormReturn<OrderIntakeFormValues>;
  orderType: OrderIntakeFormValues['orderType'];
  selectedCustomer: CustomerRecord | null;
}

const radioPillClass =
  'relative inline-flex min-h-11 cursor-pointer select-none items-center gap-2 rounded-md border px-3 text-sm font-medium transition-colors has-[:focus-visible]:outline-[3px] has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-solid has-[:focus-visible]:outline-ring';
const radioPillSelectedClass = 'border-primary/40 bg-primary/10 text-primary';
const radioPillIdleClass = 'border-border bg-background text-muted-foreground hover:bg-accent';

interface RadioPillProps {
  id?: string;
  name: string;
  value: string;
  checked: boolean;
  onChange: () => void;
  children: ReactNode;
}

function RadioPill({ id, name, value, checked, onChange, children }: RadioPillProps) {
  return (
    <label className={`${radioPillClass} ${checked ? radioPillSelectedClass : radioPillIdleClass}`}>
      <input
        id={id}
        type="radio"
        name={name}
        value={value}
        checked={checked}
        onChange={onChange}
        className="sr-only"
      />
      {children}
    </label>
  );
}

export function OrderIntakeOrderOptions({
  form,
  orderType,
  selectedCustomer,
}: OrderIntakeOrderOptionsProps) {
  const t = useTranslations('Features.dashboard.intake');
  const paymentStatus = useWatch({ control: form.control, name: 'paymentStatus' });
  const delivery = isDeliveryOrder(orderType);
  const paid = paymentStatus === PAYMENT_STATUS.PAID;

  return (
    <div className="min-w-0 space-y-6">
      <div className="space-y-3">
        <div className="space-y-2">
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            {t('orderType')}
          </p>
          <FormField
            control={form.control}
            name="orderType"
            render={({ field }) => (
              <FormItem className="space-y-2">
                <FormControl>
                  <div
                    role="radiogroup"
                    aria-label={t('orderType')}
                    className="flex flex-wrap gap-2"
                  >
                    {(['pickup', 'delivery'] as const).map((option) => (
                      <RadioPill
                        key={option}
                        id={option === 'pickup' ? 'intake-order-type-pickup' : undefined}
                        name={field.name}
                        value={option}
                        checked={field.value === option}
                        onChange={() => {
                          field.onChange(option);
                          if (option === 'delivery') {
                            applyDeliveryAddressPrefill(form, 'delivery', selectedCustomer);
                          }
                        }}
                      >
                        {t(option)}
                      </RadioPill>
                    ))}
                  </div>
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        <div className="space-y-2">
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            {t('source')}
          </p>
          <FormField
            control={form.control}
            name="source"
            render={({ field }) => (
              <FormItem className="space-y-2">
                <FormControl>
                  <div
                    role="radiogroup"
                    aria-label={t('source')}
                    className="flex flex-wrap gap-2"
                  >
                    {(['phone', 'text', 'walk_in', 'other'] as const).map((sourceOption) => (
                      <RadioPill
                        key={sourceOption}
                        id={sourceOption === 'phone' ? 'intake-source-phone' : undefined}
                        name={field.name}
                        value={sourceOption}
                        checked={field.value === sourceOption}
                        onChange={() => field.onChange(sourceOption)}
                      >
                        {t(
                          sourceOption === 'phone'
                            ? 'sourcePhone'
                            : sourceOption === 'text'
                              ? 'sourceText'
                              : sourceOption === 'walk_in'
                                ? 'sourceWalkIn'
                                : 'sourceOther'
                        )}
                      </RadioPill>
                    ))}
                  </div>
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>
      </div>

      <div className="space-y-4">
        <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
          {t('payment')}
        </p>
        <FormField
          control={form.control}
          name="paymentStatus"
          render={({ field }) => (
            <FormItem className="space-y-2">
              <FormLabel className="sr-only">{t('paymentStatus')}</FormLabel>
              <FormControl>
                <div
                  role="radiogroup"
                  aria-label={t('paymentStatus')}
                  className="flex flex-wrap gap-2"
                >
                  {(['unpaid', 'paid'] as const).map((status) => (
                    <RadioPill
                      key={status}
                      id={status === 'unpaid' ? 'intake-payment-status-unpaid' : undefined}
                      name={field.name}
                      value={status}
                      checked={field.value === status}
                      onChange={() => {
                        field.onChange(status);
                        if (status === PAYMENT_STATUS.UNPAID) {
                          form.setValue('paymentMethod', null, { shouldValidate: true });
                        }
                      }}
                    >
                      {t(status)}
                    </RadioPill>
                  ))}
                </div>
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        {paid && (
          <FormField
            control={form.control}
            name="paymentMethod"
            render={({ field }) => (
              <FormItem className="space-y-2">
                <FormLabel
                  className="text-xs text-muted-foreground"
                  required
                >
                  {t('paymentMethod')}
                </FormLabel>
                <FormControl>
                  <div
                    role="radiogroup"
                    aria-label={t('paymentMethod')}
                    className="flex flex-wrap gap-2"
                  >
                    {(['cash', 'transfer'] as const).map((method) => (
                      <RadioPill
                        key={method}
                        id={method === 'cash' ? 'intake-payment-method-cash' : undefined}
                        name={field.name}
                        value={method}
                        checked={field.value === method}
                        onChange={() => field.onChange(method)}
                      >
                        {t(method)}
                      </RadioPill>
                    ))}
                  </div>
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        )}
      </div>

      {delivery && (
        <div className="space-y-4 border-t border-border/70 pt-4">
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            {t('deliverySection')}
          </p>
          <div className="grid min-w-0 gap-3 sm:grid-cols-2">
            <IntakeCountedTextareaField
              control={form.control}
              name="deliveryAddress"
              id="intake-address"
              label={t('address')}
              placeholder={t('addressPlaceholder')}
              required
              itemClassName="min-w-0 sm:col-span-2"
            />
            <IntakeCountedTextareaField
              control={form.control}
              name="deliveryNotes"
              id="intake-delivery-notes"
              label={t('deliveryInstructions')}
              placeholder={t('deliveryInstructionsPlaceholder')}
              optional
              itemClassName="min-w-0 sm:col-span-2"
            />
            <FormField
              control={form.control}
              name="deliveryFee"
              render={({ field }) => (
                <FormItem className="min-w-0 sm:col-span-2">
                  <FormLabel
                    htmlFor="intake-delivery-fee"
                    optional
                  >
                    {t('deliveryFee')}
                  </FormLabel>
                  <FormControl>
                    <Input
                      id="intake-delivery-fee"
                      inputMode="decimal"
                      placeholder={t('deliveryFeePlaceholder')}
                      className="scroll-mb-24 sm:max-w-xs"
                      {...field}
                    />
                  </FormControl>
                  <FormDescription>{t('deliveryFeeHint')}</FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>
        </div>
      )}

      <div className="space-y-3 border-t border-border/70 pt-4">
        <IntakeCountedTextareaField
          control={form.control}
          name="notes"
          id="intake-notes"
          label={t('kitchenNotes')}
          placeholder={t('kitchenNotesPlaceholder')}
          optional
        />
      </div>
    </div>
  );
}
