'use client';

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm, useWatch } from 'react-hook-form';
import { Loader2, Plus, Search, X } from 'lucide-react';
import { z } from 'zod';

import { Button } from '@/modules/core/ui/button';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/modules/core/ui/form';
import { Input } from '@/modules/core/ui/input';
import { toast } from '@/modules/core/hooks/use-toast';
import { useCSRFToken } from '@/modules/core/hooks/use-csrf-token';
import { normalizePhoneNumber } from '@/lib/phone';
import { formatMoney } from '@/lib/money';
import { isValidDeliveryFee } from '@/modules/orders/delivery-fee';

interface CustomerRecord {
  id: string;
  name: string;
  phoneNumber: string | null;
  address: string | null;
  notes: string | null;
}

export interface ProductOption {
  id: number;
  name: string;
  price: string;
}

interface OrderIntakeFormProps {
  products: ProductOption[];
}

type CustomerMode = 'search' | 'create';

const SEARCH_MIN_LENGTH = 2;
const SEARCH_DEBOUNCE_MS = 300;
const DESKTOP_MEDIA_QUERY = '(min-width: 1024px)';

function subscribeToDesktop(callback: () => void) {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return () => {};
  }
  const media = window.matchMedia(DESKTOP_MEDIA_QUERY);
  media.addEventListener('change', callback);
  return () => media.removeEventListener('change', callback);
}

function getDesktopSnapshot() {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia(DESKTOP_MEDIA_QUERY).matches
  );
}

function getServerDesktopSnapshot() {
  return false;
}

export default function OrderIntakeForm({ products }: OrderIntakeFormProps) {
  const t = useTranslations('Features.dashboard.intake');
  const router = useRouter();
  const { getToken } = useCSRFToken();
  const isDesktop = useSyncExternalStore(
    subscribeToDesktop,
    getDesktopSnapshot,
    getServerDesktopSnapshot
  );
  const [isSaving, setIsSaving] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const [customerMode, setCustomerMode] = useState<CustomerMode>('search');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchState, setSearchState] = useState<{
    query: string;
    customers: CustomerRecord[];
  } | null>(null);
  const [isSearching, setIsSearching] = useState(false);
  const [selectedCustomer, setSelectedCustomer] = useState<CustomerRecord | null>(null);
  const [activeResultIndex, setActiveResultIndex] = useState(-1);

  const intakeSchema = useMemo(
    () =>
      z
        .object({
          personName: z.string().trim().max(120).optional(),
          personPhone: z.string().trim().max(40).optional(),
          personAddress: z.string().trim().max(500).optional(),
          personNotes: z.string().trim().max(500).optional(),
          items: z
            .array(
              z.object({
                productId: z.number().int().min(0),
                quantity: z.number().int().min(1).max(99),
              })
            )
            .min(1, t('itemsRequired')),
          orderType: z.enum(['pickup', 'delivery']),
          source: z.enum(['phone', 'text', 'walk_in', 'other']),
          paymentMethod: z.enum(['cash', 'transfer']),
          paymentStatus: z.enum(['unpaid', 'paid']),
          deliveryAddress: z.string().trim().max(500).optional(),
          deliveryFee: z.string().trim().optional(),
          notes: z.string().trim().max(500).optional(),
        })
        .superRefine((value, ctx) => {
          const needsPhone =
            value.source === 'phone' || value.source === 'text' || value.orderType === 'delivery';

          if (!selectedCustomer) {
            if (customerMode !== 'create') {
              ctx.addIssue({
                code: 'custom',
                path: ['personName'],
                message: t('customerRequired'),
              });
            } else if (!value.personName?.trim()) {
              ctx.addIssue({
                code: 'custom',
                path: ['personName'],
                message: t('customerRequired'),
              });
            }
            if (needsPhone && normalizePhoneNumber(value.personPhone).length === 0) {
              ctx.addIssue({
                code: 'custom',
                path: ['personPhone'],
                message: t('phoneRequired'),
              });
            }
          } else if (needsPhone && !selectedCustomer.phoneNumber) {
            ctx.addIssue({
              code: 'custom',
              path: ['personPhone'],
              message: t('phoneRequired'),
            });
          }

          if (value.items.some((item) => item.productId <= 0)) {
            ctx.addIssue({
              code: 'custom',
              path: ['items'],
              message: t('itemPlaceholder'),
            });
          }

          if (value.orderType === 'delivery' && !value.deliveryAddress?.trim()) {
            ctx.addIssue({
              code: 'custom',
              path: ['deliveryAddress'],
              message: t('addressRequired'),
            });
          }

          if (
            value.orderType === 'delivery' &&
            value.deliveryFee?.trim() &&
            !isValidDeliveryFee(value.deliveryFee)
          ) {
            ctx.addIssue({
              code: 'custom',
              path: ['deliveryFee'],
              message: t('deliveryFeeInvalid'),
            });
          }
        }),
    [customerMode, selectedCustomer, t]
  );

  type FormValues = z.infer<typeof intakeSchema>;

  const form = useForm<FormValues>({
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

  const selectCustomer = useCallback(
    (customer: CustomerRecord) => {
      setSelectedCustomer(customer);
      setCustomerMode('search');
      setSearchState(null);
      form.clearErrors(['personName', 'personPhone']);
      if (form.getValues('orderType') === 'delivery') {
        form.setValue('deliveryAddress', customer.address ?? '', { shouldValidate: true });
      }
    },
    [form]
  );

  useEffect(() => {
    const query = searchQuery.trim();
    if (customerMode !== 'search' || selectedCustomer || query.length < SEARCH_MIN_LENGTH) {
      return undefined;
    }
    const controller = new AbortController();
    const timer = setTimeout(() => {
      setIsSearching(true);
      fetch(`/api/customers/search?q=${encodeURIComponent(query)}`, {
        signal: controller.signal,
      })
        .then((response) => (response.ok ? response.json() : Promise.reject(new Error('failed'))))
        .then((body) => {
          if (controller.signal.aborted) return;
          const customers: CustomerRecord[] = Array.isArray(body?.data?.customers)
            ? body.data.customers
            : [];
          const digits = normalizePhoneNumber(query);
          const exactMatch =
            digits.length > 0
              ? customers.find((customer) => customer.phoneNumber === digits)
              : undefined;
          if (exactMatch) {
            selectCustomer(exactMatch);
            return;
          }
          setSearchState({ query, customers });
        })
        .catch((error: unknown) => {
          if ((error as Error)?.name !== 'AbortError') {
            console.error('Customer search failed with a request error');
          }
        })
        .finally(() => {
          if (!controller.signal.aborted) setIsSearching(false);
        });
    }, SEARCH_DEBOUNCE_MS);

    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [customerMode, searchQuery, selectedCustomer, selectCustomer]);

  const handleQueryChange = (value: string) => {
    setSearchQuery(value);
    setActiveResultIndex(-1);
    if (value.trim().length >= SEARCH_MIN_LENGTH) {
      setIsSearching(true);
    } else {
      setIsSearching(false);
      setSearchState(null);
    }
  };

  const clearNewCustomerFields = () => {
    form.setValue('personName', '');
    form.setValue('personPhone', '');
    form.setValue('personAddress', '');
    form.setValue('personNotes', '');
  };

  const changeCustomer = () => {
    setSelectedCustomer(null);
    setCustomerMode('search');
    setSearchQuery('');
    setSearchState(null);
    clearNewCustomerFields();
    form.clearErrors(['personName', 'personPhone']);
  };

  const startCreateCustomer = () => {
    const trimmed = searchQuery.trim();
    setCustomerMode('create');
    setSelectedCustomer(null);
    setSearchState(null);
    setSearchQuery('');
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
    setSearchState(null);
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

  const handleSubmit = form.handleSubmit(async (values: FormValues) => {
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

  const radioLabelClass = 'flex items-center gap-2 text-sm';
  const trimmedQuery = searchQuery.trim();
  const searchTooShort = trimmedQuery.length < SEARCH_MIN_LENGTH;
  const searchActive = customerMode === 'search' && !selectedCustomer && !searchTooShort;
  const showSearching = isSearching && searchActive;
  const visibleResults =
    searchActive && searchState?.query === trimmedQuery ? searchState.customers : [];
  const needsPhone = source === 'phone' || source === 'text' || orderType === 'delivery';
  const selectedPhoneMissing = Boolean(
    selectedCustomer && needsPhone && !selectedCustomer.phoneNumber
  );

  const summaryBar = (variant: 'inline' | 'sticky') => (
    <div
      className={
        variant === 'inline'
          ? 'flex flex-col gap-3 rounded-lg border bg-card/60 p-4 lg:sticky lg:top-0 z-10'
          : 'sticky bottom-0 z-20 -mx-4 flex flex-col gap-3 border-t bg-card/95 px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6'
      }
    >
      <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
        <p className="text-sm font-medium">
          {t('estimatedTotal')}:{' '}
          <span className="font-mono text-base">{formatMoney(estimatedTotal)}</span>
        </p>
        <p className="text-xs text-muted-foreground">
          {t('foodSubtotal')}: <span className="font-mono">{formatMoney(estimatedSubtotal)}</span>
          {orderType === 'delivery' && (
            <>
              {' · '}
              {t('deliveryFeeShort')}:{' '}
              <span className="font-mono">
                {hasValidDeliveryFee ? formatMoney(estimatedDeliveryFee) : t('deliveryFeePending')}
              </span>
            </>
          )}
        </p>
      </div>
      <div className="grid w-full">
        <Button
          type="submit"
          disabled={isSaving || products.length === 0}
        >
          {isSaving && (
            <Loader2
              className="mr-2 h-4 w-4 animate-spin"
              aria-hidden="true"
            />
          )}
          {isSaving ? t('submitting') : t('submit')}
        </Button>
      </div>
    </div>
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

                {customerMode === 'search' && !selectedCustomer && (
                  <div className="space-y-2">
                    <div className="relative">
                      <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                      <Input
                        ref={searchInputRef}
                        value={searchQuery}
                        onChange={(event) => handleQueryChange(event.target.value)}
                        onKeyDown={(event) => {
                          if (event.key === 'ArrowDown' && visibleResults.length > 0) {
                            event.preventDefault();
                            setActiveResultIndex((index) =>
                              index < visibleResults.length - 1 ? index + 1 : 0
                            );
                          } else if (event.key === 'ArrowUp' && visibleResults.length > 0) {
                            event.preventDefault();
                            setActiveResultIndex((index) =>
                              index <= 0 ? visibleResults.length - 1 : index - 1
                            );
                          } else if (event.key === 'Enter' && activeResultIndex >= 0) {
                            const active = visibleResults[activeResultIndex];
                            if (active) {
                              event.preventDefault();
                              selectCustomer(active);
                            }
                          } else if (event.key === 'Escape' && searchQuery.length > 0) {
                            event.preventDefault();
                            setSearchQuery('');
                            setSearchState(null);
                            setIsSearching(false);
                            setActiveResultIndex(-1);
                          }
                        }}
                        placeholder={t('searchPlaceholder')}
                        className="pl-8"
                        aria-label={t('searchPlaceholder')}
                        role="combobox"
                        aria-expanded={visibleResults.length > 0}
                        aria-controls={
                          visibleResults.length > 0 ? 'customer-search-results' : undefined
                        }
                        aria-autocomplete="list"
                        aria-activedescendant={
                          activeResultIndex >= 0 && visibleResults[activeResultIndex]
                            ? `customer-option-${visibleResults[activeResultIndex].id}`
                            : undefined
                        }
                      />
                    </div>
                    {showSearching && (
                      <p className="text-sm text-muted-foreground">{t('searching')}</p>
                    )}
                    <p
                      role="status"
                      aria-live="polite"
                      className="sr-only"
                    >
                      {showSearching
                        ? t('searching')
                        : searchActive && !isSearching
                          ? t('resultsCount', { count: visibleResults.length })
                          : ''}
                    </p>
                    {searchActive && !isSearching && visibleResults.length === 0 && (
                      <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-dashed p-3">
                        <p className="text-sm text-muted-foreground">{t('searchEmpty')}</p>
                        <Button
                          type="button"
                          size="sm"
                          onClick={startCreateCustomer}
                        >
                          {t('createCustomerAction')}
                        </Button>
                      </div>
                    )}
                    {!selectedCustomer && (
                      <FormField
                        control={form.control}
                        name="personName"
                        render={() => (
                          <FormItem>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    )}
                    {!isSearching && (!searchActive || visibleResults.length > 0) && (
                      <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-dashed p-3">
                        <p className="text-sm text-muted-foreground">{t('searchHint')}</p>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={startCreateCustomer}
                        >
                          {t('createCustomerAction')}
                        </Button>
                      </div>
                    )}
                    {visibleResults.length > 0 && (
                      <ul
                        id="customer-search-results"
                        role="listbox"
                        aria-label={t('customer')}
                        className="divide-y rounded-md border"
                      >
                        {visibleResults.map((customer, index) => (
                          <li
                            key={customer.id}
                            id={`customer-option-${customer.id}`}
                            role="option"
                            aria-selected={index === activeResultIndex}
                            onMouseDown={(event) => event.preventDefault()}
                            onClick={() => selectCustomer(customer)}
                            onMouseEnter={() => setActiveResultIndex(index)}
                            className={`flex cursor-pointer flex-col gap-1 px-3 py-2 text-left text-sm transition-colors hover:bg-accent ${
                              index === activeResultIndex ? 'bg-accent' : ''
                            }`}
                          >
                            <span className="flex w-full items-center justify-between gap-2">
                              <span className="font-medium">{customer.name}</span>
                              <span className="font-mono text-muted-foreground">
                                {customer.phoneNumber ?? '—'}
                              </span>
                            </span>
                            {customer.address && (
                              <span className="text-xs text-muted-foreground">
                                {customer.address}
                              </span>
                            )}
                            {customer.notes && (
                              <span className="text-xs italic text-muted-foreground">
                                “{customer.notes}”
                              </span>
                            )}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}

                {customerMode === 'create' && !selectedCustomer && (
                  <div className="space-y-3">
                    <div className="grid gap-3 sm:grid-cols-2">
                      <FormField
                        control={form.control}
                        name="personName"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel htmlFor="intake-name">{t('name')}</FormLabel>
                            <FormControl>
                              <Input
                                id="intake-name"
                                placeholder={t('namePlaceholder')}
                                {...field}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={form.control}
                        name="personPhone"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel htmlFor="intake-phone">{t('phone')}</FormLabel>
                            <FormControl>
                              <Input
                                id="intake-phone"
                                type="tel"
                                placeholder={t('phonePlaceholder')}
                                {...field}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={form.control}
                        name="personAddress"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel htmlFor="intake-customer-address">
                              {t('customerAddress')}
                            </FormLabel>
                            <FormControl>
                              <Input
                                id="intake-customer-address"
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
                        name="personNotes"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel htmlFor="intake-customer-notes">
                              {t('customerNotes')}
                            </FormLabel>
                            <FormControl>
                              <Input
                                id="intake-customer-notes"
                                placeholder={t('notesPlaceholder')}
                                {...field}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={backToSearch}
                    >
                      {t('backToSearch')}
                    </Button>
                  </div>
                )}

                {selectedCustomer && (
                  <div className="space-y-2 rounded-md border p-3 text-sm">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 space-y-1">
                        <p>
                          <span className="text-muted-foreground">{t('selectedLabel')}: </span>
                          <span className="font-medium">{selectedCustomer.name}</span>
                        </p>
                        <p className="font-mono text-xs text-muted-foreground">
                          {selectedCustomer.phoneNumber ?? t('noPhone')}
                        </p>
                        {selectedCustomer.address && (
                          <p className="text-xs text-muted-foreground">
                            {selectedCustomer.address}
                          </p>
                        )}
                        {selectedCustomer.notes && (
                          <p className="text-xs italic text-muted-foreground">
                            “{selectedCustomer.notes}”
                          </p>
                        )}
                      </div>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={changeCustomer}
                      >
                        {t('change')}
                      </Button>
                    </div>
                    {selectedPhoneMissing && (
                      <p
                        role="alert"
                        className="text-xs text-destructive"
                      >
                        {t('phoneRequired')}
                      </p>
                    )}
                  </div>
                )}

                {selectedCustomer && (
                  <FormField
                    control={form.control}
                    name="personPhone"
                    render={() => (
                      <FormItem className="hidden">
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                )}
              </fieldset>
              <fieldset className="space-y-3 rounded-md border p-4">
                <legend className="px-1 text-sm font-medium">{t('items')}</legend>

                {items.length === 0 && (
                  <p className="text-sm text-muted-foreground">{t('itemsRequired')}</p>
                )}

                <ul className="space-y-2">
                  {items.map((item, index) => (
                    <li
                      key={index}
                      className="flex items-center gap-2"
                    >
                      <select
                        aria-label={`${t('items')} ${index + 1}`}
                        value={item.productId}
                        onChange={(event) =>
                          updateItemRow(index, { productId: Number(event.target.value) })
                        }
                        className="h-9 flex-1 rounded-md border border-input bg-background px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
                      >
                        <option
                          value={0}
                          disabled
                        >
                          {t('itemPlaceholder')}
                        </option>
                        {products.map((product) => (
                          <option
                            key={product.id}
                            value={product.id}
                          >
                            {product.name} · {formatMoney(product.price)}
                          </option>
                        ))}
                      </select>
                      <Input
                        type="number"
                        min={1}
                        max={99}
                        aria-label={`${t('quantity')} ${index + 1}`}
                        value={item.quantity}
                        onChange={(event) =>
                          updateItemRow(index, { quantity: Number(event.target.value) })
                        }
                        className="w-20"
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label={`${t('removeItem')} ${index + 1}`}
                        onClick={() => removeItemRow(index)}
                      >
                        <X className="h-4 w-4" />
                      </Button>
                    </li>
                  ))}
                </ul>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={addItemRow}
                    disabled={products.length === 0}
                  >
                    <Plus
                      className="mr-1 h-4 w-4"
                      aria-hidden="true"
                    />
                    {t('addItem')}
                  </Button>
                </div>
                {products.length === 0 && (
                  <p
                    role="alert"
                    className="text-xs text-destructive"
                  >
                    {t('productsLoadFailed')}
                  </p>
                )}
                <FormField
                  control={form.control}
                  name="items"
                  render={() => (
                    <FormItem>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </fieldset>
            </div>

            <div className="space-y-6 lg:col-span-5 lg:self-start">
              {isDesktop && summaryBar('inline')}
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
                                    form.setValue(
                                      'deliveryAddress',
                                      selectedCustomer.address ?? '',
                                      {
                                        shouldValidate: true,
                                      }
                                    );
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
            </div>
          </div>

          {!isDesktop && summaryBar('sticky')}
        </form>
      </Form>
    </div>
  );
}
