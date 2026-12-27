'use client';

import type { CustomerAddress, CustomerRecord } from '@/modules/customers/types';
import type { OrderIntakeFormValues } from '@/modules/dashboard/intake-schema';
import type { CustomerMode } from '@/modules/orders/intake-contract';
import type { OrderType } from '@/modules/orders/types';
import type { KeyboardEvent } from 'react';
import type { UseFormReturn } from 'react-hook-form';

import { useCallback, useState } from 'react';

import { normalizePhoneNumber } from '@/lib/phone';
import { getUsualAddress } from '@/modules/customers/addresses';
import { formatCustomerName } from '@/modules/customers/name';
import { useCustomerSearch } from '@/modules/dashboard/customer-search-request';
import { hasStoredCustomerPhone, isDeliveryOrder } from '@/modules/orders/intake-contract';

export interface CreateCustomerDraft {
  personName?: string;
  personPhone?: string;
  personAddress?: string;
}

interface IntakeCustomerState {
  mode: CustomerMode;
  selectedCustomer: CustomerRecord | null;
  query: string;
  visibleResults: CustomerRecord[];
  isSearching: boolean;
  searchActive: boolean;
  activeResultIndex: number;
  searchError: boolean;
}

interface IntakeCustomerActions {
  handleQueryChange: (value: string) => void;
  handleSearchKeyDown: (event: KeyboardEvent<HTMLInputElement>) => void;
  activateResult: (index: number) => void;
  selectCustomer: (customer: CustomerRecord) => void;
  retrySearch: () => void;
  backToSearch: () => void;
  changeCustomer: () => void;
}

export interface IntakeCustomerPickerModel extends IntakeCustomerState, IntakeCustomerActions {
  selectedPhoneMissing: boolean;
  phoneRequired: boolean;
  startCreateCustomer: () => void;
  startCreateCustomerForSelected: () => void;
}

export interface IntakeCustomerController extends IntakeCustomerState, IntakeCustomerActions {
  startCreateCustomer: (draft?: CreateCustomerDraft) => CreateCustomerDraft;
  restoreDraft: (mode: CustomerMode, customer: CustomerRecord | null) => void;
}

/** Search results containing the phone typed verbatim select that customer. */
export function findExactPhoneMatch(
  customers: CustomerRecord[],
  query: string
): CustomerRecord | undefined {
  const digits = normalizePhoneNumber(query);
  if (digits.length === 0) return undefined;
  return customers.find((customer) => customer.phoneNumber === digits);
}

/** Seed a replacement new-customer draft from a selected phone-less customer. */
export function createCustomerDraftFromSelected(customer: CustomerRecord): CreateCustomerDraft {
  const usual = getUsualAddress(customer.addresses);
  return {
    personName: formatCustomerName(customer.name),
    ...(usual ? { personAddress: usual.address } : {}),
  };
}

/** Seed create-mode contact fields from the search query without inventing data. */
export function createCustomerDraft(query: string): CreateCustomerDraft {
  const trimmed = query.trim();
  const draft: CreateCustomerDraft = {};
  if (trimmed && /[^\d\s()+-]/.test(trimmed)) {
    draft.personName = formatCustomerName(trimmed);
  }
  if (normalizePhoneNumber(trimmed).length >= 4) {
    draft.personPhone = trimmed;
  }
  return draft;
}

export interface IntakeSimilarAddressPrompt {
  customerId: string;
  key: string;
  address: string;
  matches: CustomerAddress[];
}

export interface DeliveryDestinationPrefill {
  savedAddressId: string;
  saveAddress: boolean;
  deliveryAddress: string;
  deliveryDirections: string;
}

/**
 * A selected customer's usual saved address seeds the delivery destination
 * when the order is (or becomes) a delivery; null leaves it untouched.
 */
export function deliveryDestinationPrefill(
  orderType: OrderType,
  selectedCustomer: CustomerRecord | null
): DeliveryDestinationPrefill | null {
  if (!isDeliveryOrder(orderType) || !selectedCustomer) return null;
  const usual = getUsualAddress(selectedCustomer.addresses);
  return {
    savedAddressId: usual?.id ?? '',
    saveAddress: true,
    deliveryAddress: '',
    deliveryDirections: '',
  };
}

export function applyDeliveryDestinationPrefill(
  form: Pick<UseFormReturn<OrderIntakeFormValues>, 'setValue'>,
  orderType: OrderType,
  selectedCustomer: CustomerRecord | null
): void {
  const prefill = deliveryDestinationPrefill(orderType, selectedCustomer);
  if (prefill === null) return;
  form.setValue('savedAddressId', prefill.savedAddressId, { shouldValidate: true });
  form.setValue('saveAddress', prefill.saveAddress, { shouldValidate: false });
  form.setValue('deliveryAddress', prefill.deliveryAddress, { shouldValidate: true });
  form.setValue('deliveryDirections', prefill.deliveryDirections, { shouldValidate: true });
}

export function clearDeliveryDestinationFields(
  form: Pick<UseFormReturn<OrderIntakeFormValues>, 'setValue'>
): void {
  form.setValue('savedAddressId', '');
  form.setValue('saveAddress', true);
  form.setValue('deliveryAddress', '');
  form.setValue('deliveryDirections', '');
  form.setValue('deliveryNotes', '');
}

export function resolveIntakeCustomerMode(
  mode: CustomerMode,
  selectedCustomer: CustomerRecord | null
): CustomerMode {
  return selectedCustomer ? 'search' : mode;
}

export function isSelectedCustomerPhoneMissing(
  selectedCustomer: CustomerRecord | null,
  needsPhone: boolean
): boolean {
  return Boolean(
    selectedCustomer && needsPhone && !hasStoredCustomerPhone(selectedCustomer.phoneNumber)
  );
}

export function clearNewCustomerFields(
  form: Pick<UseFormReturn<OrderIntakeFormValues>, 'setValue'>
): void {
  form.setValue('personName', '');
  form.setValue('personPhone', '');
  form.setValue('personAddress', '');
  form.setValue('personDirections', '');
}

export function applyCreateCustomerDraft(
  form: Pick<UseFormReturn<OrderIntakeFormValues>, 'resetField' | 'setValue'>,
  draft: CreateCustomerDraft
): void {
  form.resetField('personName');
  form.resetField('personPhone');
  form.resetField('personAddress');
  form.resetField('personDirections');
  if (draft.personName !== undefined) {
    form.setValue('personName', draft.personName);
  }
  if (draft.personPhone !== undefined) {
    form.setValue('personPhone', draft.personPhone);
  }
  if (draft.personAddress !== undefined) {
    form.setValue('personAddress', draft.personAddress);
  }
}

export function useIntakeCustomer(): IntakeCustomerController {
  const [customerMode, setCustomerMode] = useState<CustomerMode>('search');
  const [selectedCustomer, setSelectedCustomer] = useState<CustomerRecord | null>(null);
  const [activeResultIndex, setActiveResultIndex] = useState(-1);
  const active = customerMode === 'search' && !selectedCustomer;

  const selectCustomer = useCallback((customer: CustomerRecord) => {
    setSelectedCustomer(customer);
    setCustomerMode('search');
    setActiveResultIndex(-1);
  }, []);

  const handleResults = useCallback(
    (customers: CustomerRecord[], query: string) => {
      const exactMatch = findExactPhoneMatch(customers, query);
      if (!exactMatch) return false;
      selectCustomer(exactMatch);
      return true;
    },
    [selectCustomer]
  );

  const {
    query,
    results: visibleResults,
    isSearching,
    searchActive,
    searchError,
    setQuery,
    clear: clearSearch,
    reset: resetSearch,
    retry: retrySearch,
  } = useCustomerSearch({ enabled: active, onResults: handleResults });

  const resetQuery = useCallback(() => {
    resetSearch();
    setActiveResultIndex(-1);
  }, [resetSearch]);

  const clearResults = useCallback(() => {
    clearSearch();
    setActiveResultIndex(-1);
  }, [clearSearch]);

  const handleQueryChange = useCallback(
    (value: string) => {
      setQuery(value);
      setActiveResultIndex(-1);
    },
    [setQuery]
  );

  const handleSearchKeyDown = useCallback(
    (event: KeyboardEvent<HTMLInputElement>) => {
      if (event.key === 'ArrowDown' && visibleResults.length > 0) {
        event.preventDefault();
        setActiveResultIndex((index) => (index < visibleResults.length - 1 ? index + 1 : 0));
      } else if (event.key === 'ArrowUp' && visibleResults.length > 0) {
        event.preventDefault();
        setActiveResultIndex((index) => (index <= 0 ? visibleResults.length - 1 : index - 1));
      } else if (event.key === 'Enter' && visibleResults.length > 0) {
        event.preventDefault();
        const result = visibleResults[activeResultIndex] ?? visibleResults[0];
        if (result) selectCustomer(result);
      } else if (event.key === 'Escape' && query.length > 0) {
        event.preventDefault();
        resetQuery();
      }
    },
    [activeResultIndex, query.length, resetQuery, selectCustomer, visibleResults]
  );

  const activateResult = useCallback((index: number) => {
    setActiveResultIndex(index);
  }, []);

  const startCreateCustomer = useCallback(
    (draftOverride?: CreateCustomerDraft): CreateCustomerDraft => {
      const draft = draftOverride ?? createCustomerDraft(query);
      setCustomerMode('create');
      setSelectedCustomer(null);
      resetQuery();
      return draft;
    },
    [query, resetQuery]
  );

  const backToSearch = useCallback(() => {
    setCustomerMode('search');
    setSelectedCustomer(null);
    clearResults();
  }, [clearResults]);

  const changeCustomer = useCallback(() => {
    setCustomerMode('search');
    setSelectedCustomer(null);
    resetQuery();
  }, [resetQuery]);

  const restoreDraft = useCallback(
    (mode: CustomerMode, customer: CustomerRecord | null) => {
      setCustomerMode(mode);
      setSelectedCustomer(customer);
      resetQuery();
    },
    [resetQuery]
  );

  return {
    mode: resolveIntakeCustomerMode(customerMode, selectedCustomer),
    selectedCustomer,
    query,
    visibleResults,
    isSearching,
    searchActive,
    activeResultIndex,
    searchError,
    handleQueryChange,
    handleSearchKeyDown,
    activateResult,
    selectCustomer,
    retrySearch,
    startCreateCustomer,
    backToSearch,
    changeCustomer,
    restoreDraft,
  };
}
