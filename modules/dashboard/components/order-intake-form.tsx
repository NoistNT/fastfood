'use client';

import type { CustomerRecord } from '@/modules/customers/types';
import type { OrderIntakeFormValues } from '@/modules/dashboard/intake-schema';
import type { ProductOption } from '@/modules/dashboard/components/order-intake-items-editor';
import type { CustomerMode } from '@/modules/orders/intake-contract';
import type { FieldErrors } from 'react-hook-form';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm, useWatch } from 'react-hook-form';

import { toast } from '@/modules/core/hooks/use-toast';
import { ApiError, mutateJson } from '@/modules/core/lib/api-client';
import {
  isCustomerRecord,
  parseIntakeOrderResult,
  parseDuplicateCustomer,
} from '@/modules/dashboard/client-contracts';
import { useIsDesktop } from '@/modules/core/hooks/use-is-desktop';
import { Form } from '@/modules/core/ui/form';
import { Button } from '@/modules/core/ui/button';
import { isValidDeliveryFee, normalizeMoney, sumMoney } from '@/lib/money';
import { isRecord } from '@/lib/type-guards';
import {
  classifyIntakeCustomerSelection,
  isCustomerMode,
  isDeliveryOrder,
  isNewCustomerSelection,
  requiresPhone,
} from '@/modules/orders/intake-contract';
import { OrderIntakeCustomerPicker } from '@/modules/dashboard/components/order-intake-customer-picker';
import { OrderIntakeItemsEditor } from '@/modules/dashboard/components/order-intake-items-editor';
import { OrderIntakeOrderOptions } from '@/modules/dashboard/components/order-intake-order-options';
import { OrderIntakeSummaryBar } from '@/modules/dashboard/components/order-intake-summary-bar';
import {
  applyCreateCustomerDraft,
  applyDeliveryAddressPrefill,
  clearNewCustomerFields,
  createCustomerDraftFromSelected,
  isSelectedCustomerPhoneMissing,
  type IntakeCustomerPickerModel,
  useIntakeCustomer,
} from '@/modules/dashboard/intake-customer';
import {
  countErrorLeaves,
  createIntakeSchema,
  getIntakeLineSubtotal,
  getItemRowErrors,
} from '@/modules/dashboard/intake-schema';

interface OrderIntakeFormProps {
  products: ProductOption[];
}

const DRAFT_STORAGE_KEY = 'fastfood.intake.draft.v1';

const DEFAULT_VALUES: OrderIntakeFormValues = {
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
};

const DRAFT_STRING_KEYS = [
  'personName',
  'personPhone',
  'personAddress',
  'personNotes',
  'deliveryAddress',
  'deliveryFee',
  'notes',
] as const;

interface IntakeDraft {
  values: Partial<OrderIntakeFormValues>;
  customerMode: CustomerMode;
  selectedCustomer: CustomerRecord | null;
}

function isIntakeDraft(value: unknown): value is IntakeDraft {
  if (!isRecord(value) || !isRecord(value.values)) return false;
  if (!isCustomerMode(value.customerMode)) return false;
  if (value.selectedCustomer !== null && !isCustomerRecord(value.selectedCustomer)) return false;
  const values = value.values;
  if (
    values.items !== undefined &&
    (!Array.isArray(values.items) ||
      !values.items.every(
        (item) =>
          isRecord(item) && typeof item.productId === 'number' && typeof item.quantity === 'number'
      ))
  ) {
    return false;
  }
  if (
    DRAFT_STRING_KEYS.some((key) => values[key] !== undefined && typeof values[key] !== 'string')
  ) {
    return false;
  }
  if (
    values.orderType !== undefined &&
    values.orderType !== 'pickup' &&
    values.orderType !== 'delivery'
  ) {
    return false;
  }
  if (
    values.source !== undefined &&
    values.source !== 'phone' &&
    values.source !== 'text' &&
    values.source !== 'walk_in' &&
    values.source !== 'other'
  ) {
    return false;
  }
  if (
    values.paymentMethod !== undefined &&
    values.paymentMethod !== 'cash' &&
    values.paymentMethod !== 'transfer'
  ) {
    return false;
  }
  if (
    values.paymentStatus !== undefined &&
    values.paymentStatus !== 'unpaid' &&
    values.paymentStatus !== 'paid'
  ) {
    return false;
  }
  return true;
}

function focusById(id: string) {
  setTimeout(() => {
    const element = document.getElementById(id);
    if (!(element instanceof HTMLElement)) return;
    element.focus();
    if (typeof element.scrollIntoView === 'function') {
      element.scrollIntoView({ block: 'center' });
    }
  }, 0);
}

export default function OrderIntakeForm({ products }: OrderIntakeFormProps) {
  const t = useTranslations('Features.dashboard.intake');
  const router = useRouter();
  const isDesktop = useIsDesktop();
  const [isSaving, setIsSaving] = useState(false);
  const [duplicateCustomer, setDuplicateCustomer] = useState<CustomerRecord | null>(null);
  const [isHydrated, setIsHydrated] = useState(false);
  const [draftRestored, setDraftRestored] = useState(false);
  const [draftSubmitted, setDraftSubmitted] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const skipNextPrefillRef = useRef(false);

  const customer = useIntakeCustomer();
  const { restoreDraft } = customer;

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
    defaultValues: DEFAULT_VALUES,
  });

  const items = useWatch({ control: form.control, name: 'items' });
  const orderType = useWatch({ control: form.control, name: 'orderType' });
  const source = useWatch({ control: form.control, name: 'source' });
  const deliveryFeeInput = useWatch({ control: form.control, name: 'deliveryFee' });
  const allValues = useWatch({ control: form.control });
  const needsPhone = requiresPhone(source, orderType);

  useEffect(() => {
    let cancelled = false;
    const timer = setTimeout(() => {
      if (cancelled) return;
      let parsedDraft: IntakeDraft | null = null;
      try {
        const raw = sessionStorage.getItem(DRAFT_STORAGE_KEY);
        if (raw) {
          const parsed: unknown = JSON.parse(raw);
          if (isIntakeDraft(parsed)) parsedDraft = parsed;
        }
      } catch {
        parsedDraft = null;
      }
      if (parsedDraft) {
        if (parsedDraft.selectedCustomer) skipNextPrefillRef.current = true;
        restoreDraft(parsedDraft.customerMode, parsedDraft.selectedCustomer);
        form.reset({ ...DEFAULT_VALUES, ...parsedDraft.values });
        setDraftRestored(true);
      }
      setIsHydrated(true);
    }, 0);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [form, restoreDraft]);

  const hasDraftContent = useMemo(() => {
    if (customer.selectedCustomer || customer.mode === 'create') return true;
    if (Array.isArray(allValues?.items) && allValues.items.length > 0) return true;
    if (allValues?.orderType !== undefined && allValues.orderType !== DEFAULT_VALUES.orderType) {
      return true;
    }
    if (allValues?.source !== undefined && allValues.source !== DEFAULT_VALUES.source) return true;
    if (
      allValues?.paymentMethod !== undefined &&
      allValues.paymentMethod !== DEFAULT_VALUES.paymentMethod
    ) {
      return true;
    }
    if (
      allValues?.paymentStatus !== undefined &&
      allValues.paymentStatus !== DEFAULT_VALUES.paymentStatus
    ) {
      return true;
    }
    return DRAFT_STRING_KEYS.some((key) => {
      const value = allValues?.[key];
      return typeof value === 'string' && value.trim().length > 0;
    });
  }, [allValues, customer.mode, customer.selectedCustomer]);

  useEffect(() => {
    if (!isHydrated || draftSubmitted) return;
    try {
      if (!hasDraftContent) {
        sessionStorage.removeItem(DRAFT_STORAGE_KEY);
        return;
      }
      const draft: IntakeDraft = {
        values: form.getValues(),
        customerMode: customer.mode,
        selectedCustomer: customer.selectedCustomer,
      };
      sessionStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(draft));
    } catch {
      // Storage may be unavailable (private mode); the form still works.
    }
  }, [
    allValues,
    customer.mode,
    customer.selectedCustomer,
    draftSubmitted,
    form,
    hasDraftContent,
    isHydrated,
  ]);

  useEffect(() => {
    if (!isHydrated || !hasDraftContent || draftSubmitted) return undefined;
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [draftSubmitted, hasDraftContent, isHydrated]);

  useEffect(() => {
    const selected = customer.selectedCustomer;
    if (!selected) return;
    form.clearErrors(['personName', 'personPhone']);
    if (skipNextPrefillRef.current) {
      skipNextPrefillRef.current = false;
      return;
    }
    applyDeliveryAddressPrefill(form, form.getValues('orderType'), selected);
  }, [customer.selectedCustomer, form]);

  useEffect(() => {
    if (!needsPhone) {
      form.clearErrors('personPhone');
    }
  }, [form, needsPhone]);

  const changeCustomer = () => {
    customer.changeCustomer();
    clearNewCustomerFields(form);
    form.clearErrors(['personName', 'personPhone']);
    setDuplicateCustomer(null);
  };

  const startCreateCustomer = () => {
    const draft = customer.startCreateCustomer();
    form.clearErrors(['personName', 'personPhone']);
    applyCreateCustomerDraft(form, draft);
    setTimeout(() => form.setFocus('personName'), 0);
  };

  const startCreateCustomerForSelected = () => {
    const selected = customer.selectedCustomer;
    if (!selected) return;
    const draft = customer.startCreateCustomer(createCustomerDraftFromSelected(selected));
    form.clearErrors(['personName', 'personPhone']);
    applyCreateCustomerDraft(form, draft);
    setTimeout(() => form.setFocus(selected.name ? 'personPhone' : 'personName'), 0);
  };

  const backToSearch = () => {
    customer.backToSearch();
    clearNewCustomerFields(form);
    form.clearErrors(['personName', 'personPhone']);
    setTimeout(() => searchInputRef.current?.focus(), 0);
  };

  const discardDraft = () => {
    form.reset(DEFAULT_VALUES);
    customer.restoreDraft('search', null);
    setDuplicateCustomer(null);
    setDraftRestored(false);
    try {
      sessionStorage.removeItem(DRAFT_STORAGE_KEY);
    } catch {
      // Storage may be unavailable (private mode).
    }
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

  // Preview policy: draft rows outside the intake contract (missing product,
  // malformed price, or invalid quantity) contribute 0.00; server pricing is
  // strict.
  const estimatedSubtotal = useMemo(() => {
    return sumMoney(
      items.map((item) => {
        const product = products.find((candidate) => candidate.id === item.productId);
        return getIntakeLineSubtotal(product, item.quantity) ?? '0.00';
      })
    );
  }, [items, products]);

  const hasValidDeliveryFee = useMemo(() => {
    const trimmed = deliveryFeeInput?.trim() ?? '';
    return isDeliveryOrder(orderType) && trimmed.length > 0 && isValidDeliveryFee(trimmed);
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
  const handleInvalid = (errors: FieldErrors<OrderIntakeFormValues>) => {
    if (errors.personName) {
      if (isNewCustomerSelection(customer.mode, Boolean(selectedCustomer))) {
        focusById('intake-name');
      } else {
        focusById('intake-customer-search');
      }
      return;
    }
    if (errors.personPhone) {
      if (isNewCustomerSelection(customer.mode, Boolean(selectedCustomer))) {
        focusById('intake-phone');
      } else if (selectedCustomer) {
        focusById('intake-create-with-phone');
      }
      return;
    }
    const itemsErrors: unknown = errors.items;
    if (itemsErrors) {
      for (let index = 0; index < items.length; index += 1) {
        const row = getItemRowErrors(itemsErrors, index);
        if (row.quantityError) {
          focusById(`intake-item-quantity-${index}`);
          return;
        }
        if (row.productError) {
          focusById(`intake-item-product-${index}`);
          return;
        }
      }
      focusById('intake-add-item');
      return;
    }
    if (errors.deliveryAddress) {
      focusById('intake-address');
      return;
    }
    if (errors.deliveryFee) {
      focusById('intake-delivery-fee');
      return;
    }
    focusById('intake-error-summary');
  };

  const handleSubmit = form.handleSubmit(async (values: OrderIntakeFormValues) => {
    setIsSaving(true);
    setDuplicateCustomer(null);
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
      const hasSelectedCustomer = Boolean(selectedCustomer);
      if (
        classifyIntakeCustomerSelection({
          hasSelectedCustomer,
          hasNewCustomer: isNewCustomerSelection(customer.mode, hasSelectedCustomer),
        }) === 'missing'
      ) {
        throw new Error(t('customerRequired'));
      }
      const isDelivery = isDeliveryOrder(values.orderType);
      await mutateJson('/api/dashboard/orders', {
        json: {
          ...customerPayload,
          items: values.items,
          orderType: values.orderType,
          source: values.source,
          paymentMethod: values.paymentMethod,
          paymentStatus: values.paymentStatus,
          deliveryAddress: isDelivery ? values.deliveryAddress?.trim() : null,
          deliveryFee: isDelivery ? optionalText(values.deliveryFee) : null,
          notes: optionalText(values.notes),
        },
        parse: parseIntakeOrderResult,
        fallbackErrorMessage: t('createFailed'),
      });

      setDraftSubmitted(true);
      try {
        sessionStorage.removeItem(DRAFT_STORAGE_KEY);
      } catch {
        // Storage may be unavailable (private mode).
      }
      toast({ description: t('successToast') });
      router.push('/dashboard/orders');
    } catch (error) {
      const duplicate =
        error instanceof ApiError ? parseDuplicateCustomer(error.details) : undefined;
      if (duplicate) {
        setDuplicateCustomer(duplicate);
      } else {
        toast({
          variant: 'destructive',
          title: t('createFailed'),
          description: error instanceof Error ? error.message : undefined,
        });
      }
    } finally {
      setIsSaving(false);
    }
  }, handleInvalid);

  const selectedPhoneMissing = isSelectedCustomerPhoneMissing(selectedCustomer, needsPhone);
  const pickerCustomer: IntakeCustomerPickerModel = {
    ...customer,
    selectedPhoneMissing,
    phoneRequired: needsPhone,
    startCreateCustomer,
    startCreateCustomerForSelected,
    backToSearch,
    changeCustomer,
  };

  const errorCount = countErrorLeaves(form.formState.errors);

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
    <div className="min-w-0 space-y-6">
      <Form {...form}>
        <form
          onSubmit={handleSubmit}
          noValidate
          className="min-w-0 space-y-4 pb-2"
        >
          {draftRestored && (
            <div
              role="status"
              className="flex flex-wrap items-center justify-between gap-2 rounded-md border bg-muted/50 px-3 py-2 text-sm"
            >
              <span>{t('draftRestored')}</span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={discardDraft}
              >
                {t('discardDraft')}
              </Button>
            </div>
          )}
          {errorCount > 0 && (
            <div
              id="intake-error-summary"
              tabIndex={-1}
              role="alert"
              className="scroll-mb-24 rounded-md border border-destructive/40 bg-destructive/5 px-3 py-2 text-sm text-destructive focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
            >
              {t('validationErrorCount', { count: errorCount })}
            </div>
          )}
          {duplicateCustomer && (
            <div
              role="alert"
              className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-destructive/40 bg-destructive/5 px-3 py-2 text-sm"
            >
              <p>{t('duplicatePhone', { name: duplicateCustomer.name })}</p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  customer.selectCustomer(duplicateCustomer);
                  setDuplicateCustomer(null);
                }}
              >
                {t('duplicatePhoneAction')}
              </Button>
            </div>
          )}
          <div className="grid min-w-0 gap-6 lg:grid-cols-12">
            <div className="min-w-0 space-y-6 lg:col-span-7">
              <fieldset className="min-w-0 scroll-mb-24 space-y-3 rounded-md border p-4">
                <legend className="px-1 text-sm font-medium">
                  {t('customer')}
                  <span
                    className="ml-0.5 text-destructive"
                    aria-hidden="true"
                  >
                    *
                  </span>
                  <span className="sr-only"> ({t('required')})</span>
                </legend>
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

            <div className="min-w-0 space-y-6 lg:col-span-5 lg:self-start">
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
