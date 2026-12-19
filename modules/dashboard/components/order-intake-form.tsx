'use client';

import type {
  CustomerMode,
  CustomerRecord,
  OrderIntakeFormValues,
} from '@/modules/dashboard/intake-schema';
import type { ProductOption } from '@/modules/dashboard/components/order-intake-items-editor';

import { useCallback, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm, useWatch } from 'react-hook-form';

import { toast } from '@/modules/core/hooks/use-toast';
import { useCSRFToken } from '@/modules/core/hooks/use-csrf-token';
import { useIsDesktop } from '@/modules/core/hooks/use-is-desktop';
import { Form } from '@/modules/core/ui/form';
import { normalizePhoneNumber } from '@/lib/phone';
import { isValidDeliveryFee } from '@/modules/orders/delivery-fee';
import { OrderIntakeCustomerPicker } from '@/modules/dashboard/components/order-intake-customer-picker';
import { OrderIntakeItemsEditor } from '@/modules/dashboard/components/order-intake-items-editor';
import { OrderIntakeOrderOptions } from '@/modules/dashboard/components/order-intake-order-options';
import { OrderIntakeSummaryBar } from '@/modules/dashboard/components/order-intake-summary-bar';
import { createIntakeSchema } from '@/modules/dashboard/intake-schema';
import { useCustomerSearch } from '@/modules/dashboard/use-customer-search';

export type { ProductOption } from '@/modules/dashboard/components/order-intake-items-editor';

interface OrderIntakeFormProps {
  products: ProductOption[];
}

export default function OrderIntakeForm({ products }: OrderIntakeFormProps) {
  const t = useTranslations('Features.dashboard.intake');
  const router = useRouter();
  const { getToken } = useCSRFToken();
  const isDesktop = useIsDesktop();
  const [isSaving, setIsSaving] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const [customerMode, setCustomerMode] = useState<CustomerMode>('search');
  const [selectedCustomer, setSelectedCustomer] = useState<CustomerRecord | null>(null);

  const intakeSchema = useMemo(
    () => createIntakeSchema(t, { customerMode, selectedCustomer }),
    [customerMode, selectedCustomer, t]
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

  const handleSelectCustomer = useCallback(
    (customer: CustomerRecord) => {
      setSelectedCustomer(customer);
      setCustomerMode('search');
      form.clearErrors(['personName', 'personPhone']);
      if (form.getValues('orderType') === 'delivery') {
        form.setValue('deliveryAddress', customer.address ?? '', { shouldValidate: true });
      }
    },
    [form]
  );

  const search = useCustomerSearch({
    active: customerMode === 'search' && !selectedCustomer,
    onSelectCustomer: handleSelectCustomer,
  });

  const clearNewCustomerFields = () => {
    form.setValue('personName', '');
    form.setValue('personPhone', '');
    form.setValue('personAddress', '');
    form.setValue('personNotes', '');
  };

  const changeCustomer = () => {
    setSelectedCustomer(null);
    setCustomerMode('search');
    search.resetQuery();
    clearNewCustomerFields();
    form.clearErrors(['personName', 'personPhone']);
  };

  const startCreateCustomer = () => {
    const trimmed = search.query.trim();
    setCustomerMode('create');
    setSelectedCustomer(null);
    search.resetQuery();
    form.clearErrors(['personName', 'personPhone']);
    form.resetField('personName');
    form.resetField('personPhone');
    form.resetField('personAddress');
    form.resetField('personNotes');
    const digits = normalizePhoneNumber(trimmed);
    if (trimmed && /[^\d\s()+-]/.test(trimmed)) {
      form.setValue('personName', trimmed);
    }
    if (digits.length >= 4) {
      form.setValue('personPhone', trimmed);
    }
    setTimeout(() => form.setFocus('personName'), 0);
  };

  const backToSearch = () => {
    setCustomerMode('search');
    setSelectedCustomer(null);
    search.resetQuery();
    clearNewCustomerFields();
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

  const estimatedSubtotal = useMemo(() => {
    return items.reduce((sum, item) => {
      const product = products.find((candidate) => candidate.id === item.productId);
      return sum + (product ? parseFloat(product.price) * item.quantity : 0);
    }, 0);
  }, [items, products]);

  const hasValidDeliveryFee = useMemo(() => {
    const trimmed = deliveryFeeInput?.trim() ?? '';
    return orderType === 'delivery' && trimmed.length > 0 && isValidDeliveryFee(trimmed);
  }, [deliveryFeeInput, orderType]);

  const estimatedDeliveryFee = useMemo(() => {
    const trimmed = deliveryFeeInput?.trim() ?? '';
    if (!hasValidDeliveryFee || !trimmed) return 0;
    return parseFloat(trimmed);
  }, [deliveryFeeInput, hasValidDeliveryFee]);

  const estimatedTotal = estimatedSubtotal + estimatedDeliveryFee;

  const optionalText = (value?: string) => {
    const trimmed = value?.trim();
    return trimmed && trimmed.length > 0 ? trimmed : null;
  };

  const handleSubmit = form.handleSubmit(async (values: OrderIntakeFormValues) => {
    setIsSaving(true);
    try {
      const csrfToken = await getToken();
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
      if (!selectedCustomer && customerMode !== 'create') {
        throw new Error(t('customerRequired'));
      }
      const response = await fetch('/api/dashboard/orders', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(csrfToken ? { 'x-csrf-token': csrfToken } : {}),
        },
        body: JSON.stringify({
          ...customerPayload,
          items: values.items,
          orderType: values.orderType,
          source: values.source,
          paymentMethod: values.paymentMethod,
          paymentStatus: values.paymentStatus,
          deliveryAddress: values.orderType === 'delivery' ? values.deliveryAddress?.trim() : null,
          deliveryFee: values.orderType === 'delivery' ? optionalText(values.deliveryFee) : null,
          notes: optionalText(values.notes),
        }),
      });

      if (!response.ok) {
        const errorBody = await response.json();
        throw new Error(errorBody.error?.message ?? t('createFailed'));
      }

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

  const needsPhone = source === 'phone' || source === 'text' || orderType === 'delivery';
  const selectedPhoneMissing = Boolean(
    selectedCustomer && needsPhone && !selectedCustomer.phoneNumber
  );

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
                  customerMode={customerMode}
                  selectedCustomer={selectedCustomer}
                  selectedPhoneMissing={selectedPhoneMissing}
                  searchInputRef={searchInputRef}
                  query={search.query}
                  visibleResults={search.visibleResults}
                  showSearching={search.showSearching}
                  searchActive={search.searchActive}
                  isSearching={search.isSearching}
                  activeResultIndex={search.activeResultIndex}
                  setActiveResultIndex={search.setActiveResultIndex}
                  onQueryChange={search.handleQueryChange}
                  onClearSearch={search.clearSearch}
                  onSelectCustomer={search.selectCustomer}
                  onStartCreateCustomer={startCreateCustomer}
                  onBackToSearch={backToSearch}
                  onChangeCustomer={changeCustomer}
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
