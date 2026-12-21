'use client';

import type { CustomerRecord } from '@/modules/customers/types';
import type { OrderIntakeFormValues } from '@/modules/dashboard/intake-schema';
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
import { Textarea } from '@/modules/core/ui/textarea';
import {
  FormOptionalMarker,
  FormRequiredMarker,
} from '@/modules/dashboard/components/form-optional-marker';
import { applyDeliveryAddressPrefill } from '@/modules/dashboard/intake-customer';
import { INTAKE_LIMITS, isDeliveryOrder } from '@/modules/orders/intake-contract';
import { PAYMENT_STATUS } from '@/modules/orders/types';

interface OrderIntakeOrderOptionsProps {
  form: UseFormReturn<OrderIntakeFormValues>;
  orderType: OrderIntakeFormValues['orderType'];
  selectedCustomer: CustomerRecord | null;
}

const radioPillClass =
  'relative inline-flex min-h-11 cursor-pointer select-none items-center gap-2 rounded-lg border px-3 text-sm font-medium transition-colors';
const radioPillSelectedClass = 'border-primary/40 bg-primary/10 text-primary';
const radioPillIdleClass = 'border-border bg-background text-muted-foreground hover:bg-accent';

const showCounter = (value: string | undefined, max: number) =>
  (value?.length ?? 0) >= max - Math.max(20, Math.floor(max * 0.2));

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
                      <label
                        key={option}
                        className={`${radioPillClass} ${
                          field.value === option ? radioPillSelectedClass : radioPillIdleClass
                        }`}
                      >
                        <input
                          id={option === 'pickup' ? 'intake-order-type-pickup' : undefined}
                          type="radio"
                          name={field.name}
                          value={option}
                          checked={field.value === option}
                          onChange={() => {
                            field.onChange(option);
                            if (option === 'delivery') {
                              applyDeliveryAddressPrefill(form, 'delivery', selectedCustomer);
                            }
                          }}
                          className="sr-only"
                        />
                        {t(option)}
                      </label>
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
                      <label
                        key={sourceOption}
                        className={`${radioPillClass} ${
                          field.value === sourceOption ? radioPillSelectedClass : radioPillIdleClass
                        }`}
                      >
                        <input
                          id={sourceOption === 'phone' ? 'intake-source-phone' : undefined}
                          type="radio"
                          name={field.name}
                          value={sourceOption}
                          checked={field.value === sourceOption}
                          onChange={() => field.onChange(sourceOption)}
                          className="sr-only"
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
                    <label
                      key={status}
                      className={`${radioPillClass} ${
                        field.value === status ? radioPillSelectedClass : radioPillIdleClass
                      }`}
                    >
                      <input
                        id={status === 'unpaid' ? 'intake-payment-status-unpaid' : undefined}
                        type="radio"
                        name={field.name}
                        value={status}
                        checked={field.value === status}
                        onChange={() => {
                          field.onChange(status);
                          if (status === PAYMENT_STATUS.UNPAID) {
                            form.setValue('paymentMethod', null, { shouldValidate: true });
                          }
                        }}
                        className="sr-only"
                      />
                      {t(status)}
                    </label>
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
                <FormLabel className="text-xs text-muted-foreground">
                  {t('paymentMethod')}
                  <FormRequiredMarker label={t('required')} />
                </FormLabel>
                <FormControl>
                  <div
                    role="radiogroup"
                    aria-label={t('paymentMethod')}
                    className="flex flex-wrap gap-2"
                  >
                    {(['cash', 'transfer'] as const).map((method) => (
                      <label
                        key={method}
                        className={`${radioPillClass} ${
                          field.value === method ? radioPillSelectedClass : radioPillIdleClass
                        }`}
                      >
                        <input
                          id={method === 'cash' ? 'intake-payment-method-cash' : undefined}
                          type="radio"
                          name={field.name}
                          value={method}
                          checked={field.value === method}
                          onChange={() => field.onChange(method)}
                          className="sr-only"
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
        )}
      </div>

      {delivery && (
        <div className="space-y-4 border-t border-border/70 pt-4">
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            {t('deliverySection')}
          </p>
          <div className="grid min-w-0 gap-3 sm:grid-cols-2">
            <FormField
              control={form.control}
              name="deliveryAddress"
              render={({ field }) => {
                const counterId = 'intake-address-count';
                const show = showCounter(field.value, INTAKE_LIMITS.longText);
                return (
                  <FormItem className="min-w-0 sm:col-span-2">
                    <FormLabel htmlFor="intake-address">
                      {t('address')}
                      <FormRequiredMarker label={t('required')} />
                    </FormLabel>
                    <FormControl>
                      <Textarea
                        id="intake-address"
                        placeholder={t('addressPlaceholder')}
                        maxLength={INTAKE_LIMITS.longText}
                        aria-required="true"
                        aria-describedby={show ? counterId : undefined}
                        className="scroll-mb-24"
                        {...field}
                      />
                    </FormControl>
                    {show && (
                      <p
                        id={counterId}
                        className="text-right text-xs text-muted-foreground"
                      >
                        {t('characterCount', {
                          count: field.value?.length ?? 0,
                          max: INTAKE_LIMITS.longText,
                        })}
                      </p>
                    )}
                    <FormMessage />
                  </FormItem>
                );
              }}
            />
            <FormField
              control={form.control}
              name="deliveryNotes"
              render={({ field }) => {
                const counterId = 'intake-delivery-notes-count';
                const show = showCounter(field.value, INTAKE_LIMITS.longText);
                return (
                  <FormItem className="min-w-0 sm:col-span-2">
                    <FormLabel htmlFor="intake-delivery-notes">
                      {t('deliveryInstructions')}
                      <span className="ml-1 text-xs font-normal text-muted-foreground">
                        ({t('optional')})
                      </span>
                    </FormLabel>
                    <FormControl>
                      <Textarea
                        id="intake-delivery-notes"
                        placeholder={t('deliveryInstructionsPlaceholder')}
                        maxLength={INTAKE_LIMITS.longText}
                        aria-describedby={show ? counterId : undefined}
                        className="scroll-mb-24"
                        {...field}
                      />
                    </FormControl>
                    {show && (
                      <p
                        id={counterId}
                        className="text-right text-xs text-muted-foreground"
                      >
                        {t('characterCount', {
                          count: field.value?.length ?? 0,
                          max: INTAKE_LIMITS.longText,
                        })}
                      </p>
                    )}
                    <FormMessage />
                  </FormItem>
                );
              }}
            />
            <FormField
              control={form.control}
              name="deliveryFee"
              render={({ field }) => (
                <FormItem className="min-w-0 sm:col-span-2">
                  <FormLabel htmlFor="intake-delivery-fee">
                    {t('deliveryFee')}
                    <FormOptionalMarker label={t('optional')} />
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
        <FormField
          control={form.control}
          name="notes"
          render={({ field }) => {
            const counterId = 'intake-notes-count';
            const show = showCounter(field.value, INTAKE_LIMITS.longText);
            return (
              <FormItem className="min-w-0">
                <FormLabel htmlFor="intake-notes">
                  {t('kitchenNotes')}
                  <FormOptionalMarker label={t('optional')} />
                </FormLabel>
                <FormControl>
                  <Textarea
                    id="intake-notes"
                    placeholder={t('kitchenNotesPlaceholder')}
                    maxLength={INTAKE_LIMITS.longText}
                    aria-describedby={show ? counterId : undefined}
                    className="scroll-mb-24"
                    {...field}
                  />
                </FormControl>
                {show && (
                  <p
                    id={counterId}
                    className="text-right text-xs text-muted-foreground"
                  >
                    {t('characterCount', {
                      count: field.value?.length ?? 0,
                      max: INTAKE_LIMITS.longText,
                    })}
                  </p>
                )}
                <FormMessage />
              </FormItem>
            );
          }}
        />
      </div>
    </div>
  );
}
