'use client';

import type { CustomerRecord } from '@/modules/customers/types';
import type { OrderIntakeFormValues } from '@/modules/dashboard/intake-schema';
import type { ProductOption } from '@/modules/dashboard/components/order-intake-items-editor';
import type { CustomerMode } from '@/modules/orders/intake-contract';
import type { FieldErrors } from 'react-hook-form';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm, useWatch } from 'react-hook-form';

import { formatTime } from '@/lib/dates';
import { isValidDeliveryFee, normalizeMoney, sumMoney } from '@/lib/money';
import { findSimilarSavedAddresses, normalizeAddress } from '@/modules/customers/addresses';
import { isRecord } from '@/lib/type-guards';
import { useAuth } from '@/modules/auth/context/auth-context';
import { toast } from '@/modules/core/hooks/use-toast';
import { ApiError, mutateJson } from '@/modules/core/lib/api-client';
import { Button } from '@/modules/core/ui/button';
import { Form, RequiredFieldIndicator } from '@/modules/core/ui/form';
import { ToastAction } from '@/modules/core/ui/toast';
import {
  isCustomerRecord,
  parseIntakeOrderResult,
  parseDuplicateCustomer,
} from '@/modules/dashboard/client-contracts';
import { OrderIntakeCustomerPicker } from '@/modules/dashboard/components/order-intake-customer-picker';
import { OrderIntakeItemsEditor as ItemsEditor } from '@/modules/dashboard/components/order-intake-items-editor';
import { OrderIntakeOrderOptions } from '@/modules/dashboard/components/order-intake-order-options';
import { OrderIntakeSummaryBar } from '@/modules/dashboard/components/order-intake-summary-bar';
import { intakeDraftKey } from '@/modules/dashboard/intake-draft';
import {
  applyCreateCustomerDraft,
  applyDeliveryDestinationPrefill,
  clearDeliveryDestinationFields,
  clearNewCustomerFields,
  createCustomerDraftFromSelected,
  isSelectedCustomerPhoneMissing,
  type IntakeCustomerPickerModel,
  type IntakeSimilarAddressPrompt,
  useIntakeCustomer,
} from '@/modules/dashboard/intake-customer';
import {
  countErrorLeaves,
  createIntakeSchema,
  getFieldErrorMessage,
  getIntakeLineSubtotal,
  getItemRowErrors,
} from '@/modules/dashboard/intake-schema';
import {
  classifyCustomerModeSelection,
  isCustomerMode,
  isDeliveryOrder,
  isNewCustomerSelection,
  requiresPhone,
} from '@/modules/orders/intake-contract';

interface OrderIntakeFormProps {
  products: ProductOption[];
}

const DEFAULT_VALUES: OrderIntakeFormValues = {
  personName: '',
  personPhone: '',
  personAddress: '',
  personDirections: '',
  items: [],
  orderType: 'pickup',
  source: 'phone',
  paymentMethod: null,
  paymentStatus: 'unpaid',
  savedAddressId: '',
  saveAddress: true,
  deliveryAddress: '',
  deliveryDirections: '',
  deliveryNotes: '',
  deliveryFee: '',
  notes: '',
};

const DRAFT_STRING_KEYS = [
  'personName',
  'personPhone',
  'personAddress',
  'personDirections',
  'savedAddressId',
  'deliveryAddress',
  'deliveryDirections',
  'deliveryNotes',
  'deliveryFee',
  'notes',
] as const;

interface IntakeDraft {
  values: Partial<OrderIntakeFormValues>;
  customerMode: CustomerMode;
  selectedCustomer: CustomerRecord | null;
  savedAt: string;
}

function isIntakeDraft(value: unknown): value is IntakeDraft {
  if (!isRecord(value) || !isRecord(value.values)) return false;
  if (!isCustomerMode(value.customerMode)) return false;
  if (typeof value.savedAt !== 'string' || Number.isNaN(new Date(value.savedAt).getTime())) {
    return false;
  }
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
  if (values.saveAddress !== undefined && typeof values.saveAddress !== 'boolean') {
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
    values.paymentMethod !== null &&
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
  const locale = useLocale();
  const { user } = useAuth();
  const draftKey = intakeDraftKey(user?.id ?? 'anonymous');
  const [isSaving, setIsSaving] = useState(false);
  const [duplicateCustomer, setDuplicateCustomer] = useState<CustomerRecord | null>(null);
  const [similarAddressPrompt, setSimilarAddressPrompt] =
    useState<IntakeSimilarAddressPrompt | null>(null);
  const [confirmedSeparate, setConfirmedSeparate] = useState<Set<string>>(new Set());
  const [isHydrated, setIsHydrated] = useState(false);
  const [draftRestoredAt, setDraftRestoredAt] = useState<Date | null>(null);
  const [draftSubmitted, setDraftSubmitted] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const duplicateAlertRef = useRef<HTMLDivElement>(null);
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
        const raw = sessionStorage.getItem(draftKey);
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
        setDraftRestoredAt(new Date(parsedDraft.savedAt));
      }
      setIsHydrated(true);
    }, 0);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [draftKey, form, restoreDraft]);

  const hasDraftContent = useMemo(() => {
    if (customer.selectedCustomer || customer.mode === 'create') return true;
    if (Array.isArray(allValues?.items) && allValues.items.length > 0) return true;
    if (allValues?.orderType !== undefined && allValues.orderType !== DEFAULT_VALUES.orderType) {
      return true;
    }
    if (allValues?.source !== undefined && allValues.source !== DEFAULT_VALUES.source) return true;
    if (allValues?.paymentMethod !== undefined && allValues.paymentMethod !== null) return true;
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
        sessionStorage.removeItem(draftKey);
        return;
      }
      const draft: IntakeDraft = {
        values: form.getValues(),
        customerMode: customer.mode,
        selectedCustomer: customer.selectedCustomer,
        savedAt: new Date().toISOString(),
      };
      sessionStorage.setItem(draftKey, JSON.stringify(draft));
    } catch {
      // Storage may be unavailable (private mode); the form still works.
    }
  }, [
    allValues,
    customer.mode,
    customer.selectedCustomer,
    draftKey,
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
    applyDeliveryDestinationPrefill(form, form.getValues('orderType'), selected);
  }, [customer.selectedCustomer, form]);

  useEffect(() => {
    if (!needsPhone) {
      form.clearErrors('personPhone');
    }
  }, [form, needsPhone]);

  useEffect(() => {
    if (!duplicateCustomer) return;
    const timer = setTimeout(() => {
      const alert = duplicateAlertRef.current;
      if (!alert) return;
      alert.focus();
      if (typeof alert.scrollIntoView === 'function') alert.scrollIntoView({ block: 'center' });
    }, 0);
    return () => clearTimeout(timer);
  }, [duplicateCustomer]);

  const changeCustomer = () => {
    customer.changeCustomer();
    clearNewCustomerFields(form);
    clearDeliveryDestinationFields(form);
    form.clearErrors(['personName', 'personPhone']);
    setDuplicateCustomer(null);
    setSimilarAddressPrompt(null);
    setConfirmedSeparate(new Set());
  };

  const startCreateCustomer = () => {
    const draft = customer.startCreateCustomer();
    form.clearErrors(['personName', 'personPhone']);
    applyCreateCustomerDraft(form, draft);
    clearDeliveryDestinationFields(form);
    setSimilarAddressPrompt(null);
    setConfirmedSeparate(new Set());
    setTimeout(() => form.setFocus('personName'), 0);
  };

  const startCreateCustomerForSelected = () => {
    const selected = customer.selectedCustomer;
    if (!selected) return;
    const draft = customer.startCreateCustomer(createCustomerDraftFromSelected(selected));
    form.clearErrors(['personName', 'personPhone']);
    applyCreateCustomerDraft(form, draft);
    clearDeliveryDestinationFields(form);
    setSimilarAddressPrompt(null);
    setConfirmedSeparate(new Set());
    setTimeout(() => form.setFocus(selected.name ? 'personPhone' : 'personName'), 0);
  };

  const backToSearch = () => {
    customer.backToSearch();
    clearNewCustomerFields(form);
    clearDeliveryDestinationFields(form);
    form.clearErrors(['personName', 'personPhone']);
    setSimilarAddressPrompt(null);
    setConfirmedSeparate(new Set());
    setTimeout(() => searchInputRef.current?.focus(), 0);
  };

  const discardDraft = () => {
    const snapshot = {
      values: form.getValues(),
      customerMode: customer.mode,
      selectedCustomer: customer.selectedCustomer,
      savedAt: draftRestoredAt ?? new Date(),
    };
    form.reset(DEFAULT_VALUES);
    customer.restoreDraft('search', null);
    setDuplicateCustomer(null);
    setSimilarAddressPrompt(null);
    setConfirmedSeparate(new Set());
    setDraftRestoredAt(null);
    try {
      sessionStorage.removeItem(draftKey);
    } catch {
      // Storage may be unavailable (private mode).
    }
    toast({
      description: t('draftDiscarded'),
      action: (
        <ToastAction
          altText={t('undo')}
          onClick={() => {
            form.reset(snapshot.values);
            skipNextPrefillRef.current = Boolean(snapshot.selectedCustomer);
            customer.restoreDraft(snapshot.customerMode, snapshot.selectedCustomer);
            setDraftRestoredAt(snapshot.savedAt);
            setDraftSubmitted(false);
          }}
        >
          {t('undo')}
        </ToastAction>
      ),
    });
  };

  const addProduct = (productId: number) => {
    const existingIndex = items.findIndex((item) => item.productId === productId);
    if (existingIndex >= 0) {
      updateItemRow(existingIndex, { quantity: items[existingIndex].quantity + 1 });
      return;
    }
    form.setValue('items', [...items, { productId, quantity: 1 }], { shouldValidate: false });
    form.clearErrors('items');
  };

  const updateItemRow = (
    index: number,
    patch: Partial<{ productId: number; quantity: number }>
  ) => {
    form.setValue(
      'items',
      items.map((item, i) => (i === index ? { ...item, ...patch } : item)),
      { shouldValidate: false }
    );
    form.clearErrors('items');
  };

  const removeItemRow = (index: number) => {
    form.setValue(
      'items',
      items.filter((_, i) => i !== index),
      { shouldValidate: true }
    );
  };

  const estimatedSubtotal = useMemo(() => {
    return sumMoney(
      items.map((item) => {
        const product = products.find((candidate) => candidate.id === item.productId);
        return getIntakeLineSubtotal(product, item.quantity) ?? '0.00';
      })
    );
  }, [items, products]);

  const hasDeliveryFeeInput = Boolean(deliveryFeeInput?.trim());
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
  const buildErrorItems = (errors: FieldErrors<OrderIntakeFormValues>) => {
    const errorItems: Array<{ id: string; label: string }> = [];
    const isNewCustomer = isNewCustomerSelection(customer.mode, Boolean(selectedCustomer));
    const itemFocusId = products.length === 0 ? 'intake-catalog-retry' : 'intake-product-search';
    if (errors.personName) {
      errorItems.push({
        id: isNewCustomer ? 'intake-name' : 'intake-customer-search',
        label: isNewCustomer ? t('name') : t('customer'),
      });
    }
    if (errors.personPhone) {
      errorItems.push({
        id: isNewCustomer ? 'intake-phone' : 'intake-create-with-phone',
        label: t('phone'),
      });
    }
    if (errors.personAddress) {
      errorItems.push({ id: 'intake-customer-address', label: t('customerAddress') });
    }
    if (errors.personDirections) {
      errorItems.push({ id: 'intake-customer-directions', label: t('customerDirections') });
    }
    if (errors.items) {
      items.forEach((_, index) => {
        const row = getItemRowErrors(errors.items, index);
        if (row.productError || row.quantityError) {
          errorItems.push({
            id: row.quantityError ? `intake-item-quantity-${index}` : itemFocusId,
            label: `${t('items')} ${index + 1}`,
          });
        }
      });
      if (getFieldErrorMessage(errors.items)) {
        errorItems.push({ id: itemFocusId, label: t('items') });
      }
    }
    if (errors.orderType)
      errorItems.push({ id: 'intake-order-type-pickup', label: t('orderType') });
    if (errors.source) errorItems.push({ id: 'intake-source-phone', label: t('source') });
    if (errors.paymentStatus) {
      errorItems.push({ id: 'intake-payment-status-unpaid', label: t('paymentStatus') });
    }
    if (errors.paymentMethod) {
      errorItems.push({ id: 'intake-payment-method-cash', label: t('paymentMethod') });
    }
    if (errors.savedAddressId) {
      errorItems.push({ id: 'intake-delivery-destination', label: t('deliveryDestination') });
    }
    if (errors.deliveryAddress) {
      errorItems.push({ id: 'intake-address', label: t('address') });
    }
    if (errors.deliveryDirections) {
      errorItems.push({ id: 'intake-directions', label: t('addressDirections') });
    }
    if (errors.deliveryNotes) {
      errorItems.push({ id: 'intake-delivery-notes', label: t('deliveryInstructions') });
    }
    if (errors.deliveryFee) {
      errorItems.push({ id: 'intake-delivery-fee', label: t('deliveryFee') });
    }
    if (errors.notes) errorItems.push({ id: 'intake-notes', label: t('kitchenNotes') });
    return errorItems;
  };

  const handleInvalid = (errors: FieldErrors<OrderIntakeFormValues>) => {
    const first = buildErrorItems(errors)[0];
    focusById(first?.id ?? 'intake-error-summary');
  };

  const buildSimilarAddressPrompt = (
    values: OrderIntakeFormValues,
    confirmed: Set<string>
  ): IntakeSimilarAddressPrompt | null => {
    if (!isDeliveryOrder(values.orderType) || !selectedCustomer) return null;
    if (optionalText(values.savedAddressId)) return null;
    if (values.saveAddress === false) return null;
    if (selectedCustomer.addresses.length === 0) return null;
    const address = values.deliveryAddress?.trim() ?? '';
    const key = normalizeAddress(address);
    if (!key || confirmed.has(key)) return null;
    const matches = findSimilarSavedAddresses(selectedCustomer.addresses, address).map(
      (match) => match.address
    );
    if (matches.length === 0) return null;
    return { customerId: selectedCustomer.id, key, address, matches };
  };

  const submitOrder = async (values: OrderIntakeFormValues, confirmed = confirmedSeparate) => {
    const prompt = buildSimilarAddressPrompt(values, confirmed);
    if (prompt) {
      setSimilarAddressPrompt(prompt);
      return;
    }
    setSimilarAddressPrompt(null);
    setIsSaving(true);
    setDuplicateCustomer(null);
    try {
      if (classifyCustomerModeSelection(customer.mode, Boolean(selectedCustomer)) === 'missing') {
        throw new Error(t('customerRequired'));
      }
      const isDelivery = isDeliveryOrder(values.orderType);
      const newCustomerAddress = isDelivery ? null : optionalText(values.personAddress);
      const newCustomerDirections = isDelivery ? null : optionalText(values.personDirections);
      const customerPayload = selectedCustomer
        ? { customerId: selectedCustomer.id }
        : {
            customer: {
              name: values.personName?.trim() ?? '',
              phoneNumber: optionalText(values.personPhone),
              addresses: newCustomerAddress
                ? [{ address: newCustomerAddress, directions: newCustomerDirections ?? '' }]
                : [],
              ...(!newCustomerAddress && newCustomerDirections
                ? { pendingDirections: newCustomerDirections }
                : {}),
            },
          };
      const savedAddressId = isDelivery ? optionalText(values.savedAddressId) : null;
      const usingSavedAddress = Boolean(
        savedAddressId &&
        selectedCustomer?.addresses.some((address) => address.id === savedAddressId)
      );
      const saveAddress = isDelivery && !usingSavedAddress ? values.saveAddress !== false : false;
      await mutateJson('/api/dashboard/orders', {
        json: {
          ...customerPayload,
          items: values.items,
          orderType: values.orderType,
          source: values.source,
          paymentMethod: values.paymentStatus === 'paid' ? (values.paymentMethod ?? null) : null,
          paymentStatus: values.paymentStatus,
          savedAddressId,
          saveAddress,
          deliveryAddress:
            isDelivery && !usingSavedAddress ? optionalText(values.deliveryAddress) : null,
          deliveryDirections:
            isDelivery && !usingSavedAddress ? optionalText(values.deliveryDirections) : null,
          deliveryNotes: isDelivery ? optionalText(values.deliveryNotes) : null,
          deliveryFee: isDelivery ? optionalText(values.deliveryFee) : null,
          notes: optionalText(values.notes),
        },
        parse: parseIntakeOrderResult,
        fallbackErrorMessage: t('createFailed'),
      });

      setDraftSubmitted(true);
      setDraftRestoredAt(null);
      setSimilarAddressPrompt(null);
      setConfirmedSeparate(new Set());
      try {
        sessionStorage.removeItem(draftKey);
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
  };

  const handleSubmit = form.handleSubmit((values) => submitOrder(values), handleInvalid);

  const handleUseSavedAddress = async () => {
    const match = similarAddressPrompt?.matches[0];
    if (!match) return;
    form.setValue('savedAddressId', match.id, { shouldValidate: true });
    form.setValue('saveAddress', false, { shouldValidate: false });
    form.setValue('deliveryAddress', '', { shouldValidate: false });
    form.setValue('deliveryDirections', '', { shouldValidate: false });
    setSimilarAddressPrompt(null);
    const updatedValues: OrderIntakeFormValues = {
      ...form.getValues(),
      savedAddressId: match.id,
      saveAddress: false,
      deliveryAddress: '',
      deliveryDirections: '',
    };
    await submitOrder(updatedValues, confirmedSeparate);
  };

  const handleSaveAsSeparate = async () => {
    if (!similarAddressPrompt) return;
    const nextConfirmed = new Set(confirmedSeparate);
    nextConfirmed.add(similarAddressPrompt.key);
    setConfirmedSeparate(nextConfirmed);
    setSimilarAddressPrompt(null);
    await submitOrder(form.getValues(), nextConfirmed);
  };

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

  const errors = form.formState.errors;
  const errorCount = countErrorLeaves(errors);
  const errorItems = buildErrorItems(errors);

  const hasItems = items.length > 0;

  return (
    <Form {...form}>
      <form
        onSubmit={handleSubmit}
        noValidate
        className="flex min-h-0 min-w-0 flex-1 flex-col"
      >
        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto pr-1">
          <div className="space-y-3">
            {draftRestoredAt && (
              <div
                role="status"
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-muted/50 px-3 py-2 text-sm"
              >
                <span>
                  {t('draftRestored')}{' '}
                  <span className="font-mono text-xs text-muted-foreground">
                    · {formatTime(draftRestoredAt, { locale })}
                  </span>
                </span>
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
                className="scroll-mb-24 space-y-2 rounded-lg bg-destructive/5 px-3 py-2 text-sm text-destructive focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
              >
                <p>{t('validationErrorCount', { count: errorCount })}</p>
                {errorItems.length > 0 && (
                  <ul className="flex flex-wrap gap-x-3 gap-y-1 text-xs">
                    {errorItems.map((item, index) => (
                      <li key={`${item.id}-${index}`}>
                        <button
                          type="button"
                          data-slot="button"
                          className="inline-flex min-h-11 items-center underline underline-offset-2 hover:text-foreground"
                          onClick={() => focusById(item.id)}
                        >
                          {item.label}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
            {duplicateCustomer && (
              <div
                ref={duplicateAlertRef}
                id="intake-duplicate-phone"
                role="alert"
                tabIndex={-1}
                className="flex flex-col gap-2 rounded-lg bg-destructive/5 px-3 py-2 text-sm focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring sm:flex-row sm:items-center sm:justify-between"
              >
                <p>{t('duplicatePhone', { name: duplicateCustomer.name })}</p>
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setDuplicateCustomer(null);
                      focusById('intake-phone');
                    }}
                  >
                    {t('editPhone')}
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => {
                      customer.selectCustomer(duplicateCustomer);
                      setDuplicateCustomer(null);
                    }}
                  >
                    {t('duplicatePhoneAction')}
                  </Button>
                </div>
              </div>
            )}
          </div>

          <div className="min-w-0 divide-y divide-border rounded-xl border bg-card">
            <section className="min-w-0 space-y-3 p-4 sm:p-5">
              <h2 className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                {t('customer')}
                <RequiredFieldIndicator />
              </h2>
              <OrderIntakeCustomerPicker
                form={form}
                searchInputRef={searchInputRef}
                customer={pickerCustomer}
                orderType={orderType}
              />
            </section>
            <section className="min-w-0 p-4 sm:p-5">
              <ItemsEditor
                form={form}
                items={items}
                products={products}
                onAddProduct={addProduct}
                onUpdateItem={updateItemRow}
                onRemoveItem={removeItemRow}
              />
            </section>
            <section className="min-w-0 p-4 sm:p-5">
              <OrderIntakeOrderOptions
                form={form}
                orderType={orderType}
                selectedCustomer={selectedCustomer}
                similarAddressPrompt={
                  similarAddressPrompt && similarAddressPrompt.customerId === selectedCustomer?.id
                    ? similarAddressPrompt
                    : null
                }
                onUseSavedAddress={() => void handleUseSavedAddress()}
                onSaveAsSeparate={() => void handleSaveAsSeparate()}
              />
            </section>
          </div>
        </div>

        <div className="mt-4 shrink-0">
          <OrderIntakeSummaryBar
            estimatedTotal={estimatedTotal}
            estimatedSubtotal={estimatedSubtotal}
            estimatedDeliveryFee={estimatedDeliveryFee}
            hasValidDeliveryFee={hasValidDeliveryFee}
            hasDeliveryFeeInput={hasDeliveryFeeInput}
            orderType={orderType}
            isSaving={isSaving}
            hasProducts={products.length > 0}
            hasItems={hasItems}
          />
        </div>
      </form>
    </Form>
  );
}
