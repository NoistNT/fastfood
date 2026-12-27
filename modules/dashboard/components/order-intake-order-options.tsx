'use client';

import type { CustomerRecord } from '@/modules/customers/types';
import type { OrderIntakeFormValues } from '@/modules/dashboard/intake-schema';
import type { ReactNode } from 'react';
import type { UseFormReturn } from 'react-hook-form';

import { useTranslations } from 'next-intl';
import { useWatch } from 'react-hook-form';

import { Badge } from '@/modules/core/ui/badge';
import { Button } from '@/modules/core/ui/button';
import { Checkbox } from '@/modules/core/ui/checkbox';
import {
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/modules/core/ui/form';
import { Input } from '@/modules/core/ui/input';
import { sortAddressesUsualFirst } from '@/modules/customers/addresses';
import { formatCustomerName } from '@/modules/customers/name';
import { IntakeCountedTextareaField } from '@/modules/dashboard/components/order-intake-counted-textarea-field';
import {
  applyDeliveryDestinationPrefill,
  type IntakeSimilarAddressPrompt,
} from '@/modules/dashboard/intake-customer';
import { isDeliveryOrder } from '@/modules/orders/intake-contract';
import { PAYMENT_STATUS } from '@/modules/orders/types';

interface OrderIntakeOrderOptionsProps {
  form: UseFormReturn<OrderIntakeFormValues>;
  orderType: OrderIntakeFormValues['orderType'];
  selectedCustomer: CustomerRecord | null;
  similarAddressPrompt: IntakeSimilarAddressPrompt | null;
  onUseSavedAddress: () => void;
  onSaveAsSeparate: () => void;
}

const radioPillClass =
  'relative inline-flex min-h-11 max-w-full cursor-pointer select-none items-center gap-2 rounded-md border px-3 text-sm font-medium transition-colors has-[:focus-visible]:outline-[3px] has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-solid has-[:focus-visible]:outline-ring';
const radioPillSelectedClass = 'border-primary/40 bg-primary/10 text-link';
const radioPillIdleClass = 'border-border bg-background text-muted-foreground hover:bg-accent';

interface RadioPillProps {
  id?: string;
  name: string;
  value: string;
  checked: boolean;
  onChange: () => void;
  ariaLabel?: string;
  children: ReactNode;
}

function RadioPill({ id, name, value, checked, onChange, ariaLabel, children }: RadioPillProps) {
  return (
    <label className={`${radioPillClass} ${checked ? radioPillSelectedClass : radioPillIdleClass}`}>
      <input
        id={id}
        type="radio"
        name={name}
        value={value}
        checked={checked}
        onChange={onChange}
        aria-label={ariaLabel}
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
  similarAddressPrompt,
  onUseSavedAddress,
  onSaveAsSeparate,
}: OrderIntakeOrderOptionsProps) {
  const t = useTranslations('Features.dashboard.intake');
  const paymentStatus = useWatch({ control: form.control, name: 'paymentStatus' });
  const savedAddressId = useWatch({ control: form.control, name: 'savedAddressId' }) ?? '';
  const personName = useWatch({ control: form.control, name: 'personName' }) ?? '';
  const delivery = isDeliveryOrder(orderType);
  const paid = paymentStatus === PAYMENT_STATUS.PAID;
  const savedAddresses = sortAddressesUsualFirst(selectedCustomer?.addresses ?? []);
  const hasSavedAddresses = savedAddresses.length > 0;
  const selectedSavedAddress =
    savedAddresses.find((address) => address.id === savedAddressId) ?? null;
  const saveName = formatCustomerName(selectedCustomer?.name ?? personName.trim());
  const saveAddressLabel = saveName
    ? t('saveAddressToCustomer', { name: saveName })
    : t('saveAddressToCustomerFallback');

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
                            applyDeliveryDestinationPrefill(form, 'delivery', selectedCustomer);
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
            {hasSavedAddresses && (
              <FormField
                control={form.control}
                name="savedAddressId"
                render={({ field }) => (
                  <FormItem className="min-w-0 sm:col-span-2">
                    <p className="text-sm font-medium">{t('deliveryDestination')}</p>
                    <FormControl>
                      <div
                        id="intake-delivery-destination"
                        role="radiogroup"
                        aria-label={t('deliveryDestination')}
                        tabIndex={-1}
                        className="flex flex-wrap gap-2 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        {savedAddresses.map((address, index) => (
                          <RadioPill
                            key={address.id}
                            id={index === 0 ? 'intake-delivery-destination-0' : undefined}
                            name={field.name}
                            value={address.id}
                            checked={field.value === address.id}
                            ariaLabel={
                              address.isDefault
                                ? `${address.address} ${t('usual')}`
                                : address.address
                            }
                            onChange={() => {
                              field.onChange(address.id);
                              form.setValue('saveAddress', false, { shouldValidate: false });
                              form.setValue('deliveryAddress', '', { shouldValidate: false });
                              form.setValue('deliveryDirections', '', { shouldValidate: false });
                            }}
                          >
                            <span className="min-w-0 break-words text-left">{address.address}</span>
                            {address.isDefault && <Badge variant="secondary">{t('usual')}</Badge>}
                          </RadioPill>
                        ))}
                        <RadioPill
                          id="intake-delivery-destination-other"
                          name={field.name}
                          value=""
                          checked={field.value === ''}
                          ariaLabel={t('anotherAddress')}
                          onChange={() => {
                            field.onChange('');
                            form.setValue('saveAddress', true, { shouldValidate: false });
                            form.setValue('deliveryAddress', '', { shouldValidate: false });
                            form.setValue('deliveryDirections', '', { shouldValidate: false });
                          }}
                        >
                          <span className="break-words text-left">{t('anotherAddress')}</span>
                        </RadioPill>
                      </div>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            )}
            {selectedSavedAddress ? (
              <div className="min-w-0 space-y-2 rounded-lg bg-muted/40 p-3 text-sm sm:col-span-2">
                <div>
                  <p className="text-xs text-muted-foreground">{t('address')}</p>
                  <p className="break-words font-medium">{selectedSavedAddress.address}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">{t('addressDirections')}</p>
                  <p className="break-words text-muted-foreground">
                    {selectedSavedAddress.directions || '—'}
                  </p>
                </div>
              </div>
            ) : (
              <>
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
                  name="deliveryDirections"
                  id="intake-directions"
                  label={t('addressDirections')}
                  placeholder={t('addressDirectionsPlaceholder')}
                  optional
                  itemClassName="min-w-0 sm:col-span-2"
                />
              </>
            )}
            {!selectedSavedAddress && (
              <FormField
                control={form.control}
                name="saveAddress"
                render={({ field }) => (
                  <FormItem className="min-w-0 sm:col-span-2">
                    <div className="rounded-lg border border-border/70 bg-muted/20 p-3">
                      <label
                        htmlFor="intake-save-address"
                        className="flex min-h-11 cursor-pointer items-start gap-3 text-sm"
                      >
                        <Checkbox
                          id="intake-save-address"
                          checked={field.value ?? true}
                          onCheckedChange={(checked) => field.onChange(checked === true)}
                          aria-describedby="intake-save-address-hint"
                          className="mt-0.5"
                        />
                        <span className="min-w-0 space-y-1">
                          <span className="block font-medium">{saveAddressLabel}</span>
                          <span
                            id="intake-save-address-hint"
                            className="block text-xs text-muted-foreground"
                          >
                            {t('saveAddressHint')}
                          </span>
                        </span>
                      </label>
                    </div>
                    <FormMessage />
                  </FormItem>
                )}
              />
            )}
            {similarAddressPrompt && (
              <div
                role="alert"
                className="min-w-0 space-y-2 rounded-md border bg-muted p-3 text-sm sm:col-span-2"
              >
                <p>
                  {t('similarAddressPrompt', {
                    address:
                      similarAddressPrompt.matches[0]?.address ?? similarAddressPrompt.address,
                  })}
                </p>
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={onUseSavedAddress}
                  >
                    {t('useSavedAddress')}
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={onSaveAsSeparate}
                  >
                    {t('saveAsSeparate')}
                  </Button>
                </div>
              </div>
            )}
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
                      className="scroll-mb-24 font-mono sm:max-w-xs"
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
