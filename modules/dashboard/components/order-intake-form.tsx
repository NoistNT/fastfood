'use client';

import type { OrderIntakeFormValues } from '@/modules/dashboard/intake-schema';
import type { ProductOption } from '@/modules/dashboard/components/order-intake-items-editor';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm, useWatch } from 'react-hook-form';

import { toast } from '@/modules/core/hooks/use-toast';
import { mutateJson } from '@/modules/core/lib/api-client';
import { parseIntakeOrderResult } from '@/modules/dashboard/client-contracts';
import { useIsDesktop } from '@/modules/core/hooks/use-is-desktop';
import { Form } from '@/modules/core/ui/form';
import { isValidMoney, lineSubtotal, normalizeMoney, sumMoney } from '@/lib/money';
import { isValidDeliveryFee } from '@/modules/orders/delivery-fee';
import { requiresPhone } from '@/modules/orders/validation';
import { OrderIntakeCustomerPicker } from '@/modules/dashboard/components/order-intake-customer-picker';
import { OrderIntakeItemsEditor } from '@/modules/dashboard/components/order-intake-items-editor';
import { OrderIntakeOrderOptions } from '@/modules/dashboard/components/order-intake-order-options';
import { OrderIntakeSummaryBar } from '@/modules/dashboard/components/order-intake-summary-bar';
import {
  applyCreateCustomerDraft,
  applyDeliveryAddressPrefill,
  clearNewCustomerFields,
  isSelectedCustomerPhoneMissing,
  useIntakeCustomer,
} from '@/modules/dashboard/intake-customer';
import { createIntakeSchema } from '@/modules/dashboard/intake-schema';

interface OrderIntakeFormProps {
  products: ProductOption[];
}

export default function OrderIntakeForm({ products }: OrderIntakeFormProps) {
  const t = useTranslations('Features.dashboard.intake');
  const router = useRouter();
  const isDesktop = useIsDesktop();
  const [isSaving, setIsSaving] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const customer = useIntakeCustomer();

  const intakeSchema = useMemo(
    () =>
      createIntakeSchema(t, {
        customerMode: customer.mode,
        selectedCustomer: customer.selectedCustomer,
      }),
    [customer.mode, customer.selectedCustomer, t]
  );

  const form = useForm<OrderIntakeFormValues>({
    resolver: zodResolver(intakeSchema),
    defaultValues: {
      personName: '',
      personPhone: '',
      personAddress: '',
      personNotes: '',
      items: [],
      orderType: 'pickup',
      source: 'phone',
      paymentMethod: 'cash',
      paymentStatus: 'unpaid',
      deliveryAddress: '',
      deliveryFee: '',
      notes: '',
    },
  });

  const items = useWatch({ control: form.control, name: 'items' });
  const orderType = useWatch({ control: form.control, name: 'orderType' });
  const source = useWatch({ control: form.control, name: 'source' });
  const deliveryFeeInput = useWatch({ control: form.control, name: 'deliveryFee' });

  useEffect(() => {
    const selected = customer.selectedCustomer;
    if (!selected) return;
    form.clearErrors(['personName', 'personPhone']);
    applyDeliveryAddressPrefill(form, form.getValues('orderType'), selected);
  }, [customer.selectedCustomer, form]);

  const changeCustomer = () => {
    customer.changeCustomer();
    clearNewCustomerFields(form);
    form.clearErrors(['personName', 'personPhone']);
  };

  const startCreateCustomer = () => {
    const draft = customer.startCreateCustomer();
    form.clearErrors(['personName', 'personPhone']);
    applyCreateCustomerDraft(form, draft);
    setTimeout(() => form.setFocus('personName'), 0);
  };

  const backToSearch = () => {
    customer.backToSearch();
    clearNewCustomerFields(form);
    form.clearErrors(['personName', 'personPhone']);
    setTimeout(() => searchInputRef.current?.focus(), 0);
  };

  const addItemRow = () => {
    if (products.length === 0) return;
    form.setValue('items', [...items, { productId: 0, quantity: 1 }], {
      shouldValidate: false,
    });
  };

  const updateItemRow = (
    index: number,
    patch: Partial<{ productId: number; quantity: number }>
  ) => {
    form.setValue(
      'items',
      items.map((item, i) => (i === index ? { ...item, ...patch } : item)),
      { shouldValidate: true }
    );
  };

  const removeItemRow = (index: number) => {
    form.setValue(
      'items',
      items.filter((_, i) => i !== index),
      { shouldValidate: true }
    );
  };

  // Preview policy: draft rows outside the intake schema (missing product,
  // malformed price, or quantity not in 1..99) contribute 0.00; server pricing
  // is strict.
  const estimatedSubtotal = useMemo(() => {
    return sumMoney(
      items.map((item) => {
        const product = products.find((candidate) => candidate.id === item.productId);
        if (
          !product ||
          !isValidMoney(product.price) ||
          !Number.isInteger(item.quantity) ||
          item.quantity < 1 ||
          item.quantity > 99
        ) {
          return '0.00';
        }
        return lineSubtotal(product.price, item.quantity);
      })
    );
  }, [items, products]);

  const hasValidDeliveryFee = useMemo(() => {
    const trimmed = deliveryFeeInput?.trim() ?? '';
    return orderType === 'delivery' && trimmed.length > 0 && isValidDeliveryFee(trimmed);
  }, [deliveryFeeInput, orderType]);

  const estimatedDeliveryFee = useMemo(() => {
    const trimmed = deliveryFeeInput?.trim() ?? '';
    if (!hasValidDeliveryFee || !trimmed) return '0.00';
    return normalizeMoney(trimmed);
  }, [deliveryFeeInput, hasValidDeliveryFee]);

  const estimatedTotal = sumMoney([estimatedSubtotal, estimatedDeliveryFee]);

  const optionalText = (value?: string) => {
    const trimmed = value?.trim();
    return trimmed && trimmed.length > 0 ? trimmed : null;
  };

  const selectedCustomer = customer.selectedCustomer;
  const handleSubmit = form.handleSubmit(async (values: OrderIntakeFormValues) => {
    setIsSaving(true);
    try {
      const customerPayload = selectedCustomer
        ? { customerId: selectedCustomer.id }
        : {
            customer: {
              name: values.personName?.trim() ?? '',
              phoneNumber: optionalText(values.personPhone),
              address: optionalText(values.personAddress),
              notes: optionalText(values.personNotes),
            },
          };
      if (!selectedCustomer && customer.mode !== 'create') {
        throw new Error(t('customerRequired'));
      }
      await mutateJson('/api/dashboard/orders', {
        json: {
          ...customerPayload,
          items: values.items,
          orderType: values.orderType,
          source: values.source,
          paymentMethod: values.paymentMethod,
          paymentStatus: values.paymentStatus,
          deliveryAddress: values.orderType === 'delivery' ? values.deliveryAddress?.trim() : null,
          deliveryFee: values.orderType === 'delivery' ? optionalText(values.deliveryFee) : null,
          notes: optionalText(values.notes),
        },
        parse: parseIntakeOrderResult,
        fallbackErrorMessage: t('createFailed'),
      });

      toast({ description: t('successToast') });
      router.push('/dashboard/orders');
    } catch (error) {
      toast({
        variant: 'destructive',
        title: t('createFailed'),
        description: error instanceof Error ? error.message : undefined,
      });
    } finally {
      setIsSaving(false);
    }
  });

  const needsPhone = requiresPhone(source, orderType);
  const selectedPhoneMissing = isSelectedCustomerPhoneMissing(selectedCustomer, needsPhone);
  const pickerCustomer = {
    mode: customer.mode,
    selectedCustomer,
    selectedPhoneMissing,
    query: customer.query,
    visibleResults: customer.visibleResults,
    isSearching: customer.isSearching,
    searchActive: customer.searchActive,
    showSearching: customer.showSearching,
    activeResultIndex: customer.activeResultIndex,
    onQueryChange: customer.handleQueryChange,
    onSearchKeyDown: customer.handleSearchKeyDown,
    onActivateResult: customer.activateResult,
    onSelectCustomer: customer.selectCustomer,
    onStartCreateCustomer: startCreateCustomer,
    onBackToSearch: backToSearch,
    onChangeCustomer: changeCustomer,
  };

  const summaryBar = (variant: 'inline' | 'sticky') => (
    <OrderIntakeSummaryBar
      variant={variant}
      estimatedTotal={estimatedTotal}
      estimatedSubtotal={estimatedSubtotal}
      estimatedDeliveryFee={estimatedDeliveryFee}
      hasValidDeliveryFee={hasValidDeliveryFee}
      orderType={orderType}
      isSaving={isSaving}
      hasProducts={products.length > 0}
    />
  );

  return (
    <div className="space-y-6">
      <Form {...form}>
        <form
          onSubmit={handleSubmit}
          noValidate
        >
          <div className="grid gap-6 lg:grid-cols-12">
            <div className="space-y-6 lg:col-span-7">
              <fieldset className="space-y-3 rounded-md border p-4">
                <legend className="px-1 text-sm font-medium">{t('customer')}</legend>
                <OrderIntakeCustomerPicker
                  form={form}
                  searchInputRef={searchInputRef}
                  customer={pickerCustomer}
                />
              </fieldset>
              <OrderIntakeItemsEditor
                form={form}
                items={items}
                products={products}
                onAddItem={addItemRow}
                onUpdateItem={updateItemRow}
                onRemoveItem={removeItemRow}
              />
            </div>

            <div className="space-y-6 lg:col-span-5 lg:self-start">
              {isDesktop && summaryBar('inline')}
              <OrderIntakeOrderOptions
                form={form}
                orderType={orderType}
                selectedCustomer={selectedCustomer}
              />
            </div>
          </div>

          {!isDesktop && summaryBar('sticky')}
        </form>
      </Form>
    </div>
  );
}
