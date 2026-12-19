'use client';

import type { CustomerRecord } from '@/modules/customers/types';
import type { CustomerMode, OrderIntakeFormValues } from '@/modules/dashboard/intake-schema';
import type { KeyboardEvent } from 'react';
import type { UseFormReturn } from 'react-hook-form';

import { useCallback, useEffect, useMemo, useState } from 'react';

import { normalizePhoneNumber } from '@/lib/phone';
import { requestCustomerSearch } from '@/modules/dashboard/customer-search-request';
import { ORDER_TYPE, type OrderType } from '@/modules/orders/types';

export const CUSTOMER_SEARCH_MIN_LENGTH = 2;
export const CUSTOMER_SEARCH_DEBOUNCE_MS = 300;

interface SearchState {
  query: string;
  customers: CustomerRecord[];
}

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
  showSearching: boolean;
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
  return {
    personName: customer.name,
    ...(customer.address ? { personAddress: customer.address } : {}),
  };
}

/** Seed create-mode contact fields from the search query without inventing data. */
export function createCustomerDraft(query: string): CreateCustomerDraft {
  const trimmed = query.trim();
  const draft: CreateCustomerDraft = {};
  if (trimmed && /[^\d\s()+-]/.test(trimmed)) {
    draft.personName = trimmed;
  }
  if (normalizePhoneNumber(trimmed).length >= 4) {
    draft.personPhone = trimmed;
  }
  return draft;
}

/**
 * A selected customer's address seeds the delivery address when the order is
 * (or becomes) a delivery; null leaves the current address untouched.
 */
export function deliveryAddressPrefill(
  orderType: OrderType,
  selectedCustomer: CustomerRecord | null
): string | null {
  if (orderType !== ORDER_TYPE.DELIVERY || !selectedCustomer) return null;
  return selectedCustomer.address ?? '';
}

export function applyDeliveryAddressPrefill(
  form: Pick<UseFormReturn<OrderIntakeFormValues>, 'setValue'>,
  orderType: OrderType,
  selectedCustomer: CustomerRecord | null
): void {
  const prefill = deliveryAddressPrefill(orderType, selectedCustomer);
  if (prefill === null) return;
  form.setValue('deliveryAddress', prefill, { shouldValidate: true });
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
  return Boolean(selectedCustomer && needsPhone && !selectedCustomer.phoneNumber);
}

export function clearNewCustomerFields(
  form: Pick<UseFormReturn<OrderIntakeFormValues>, 'setValue'>
): void {
  form.setValue('personName', '');
  form.setValue('personPhone', '');
  form.setValue('personAddress', '');
  form.setValue('personNotes', '');
}

export function applyCreateCustomerDraft(
  form: Pick<UseFormReturn<OrderIntakeFormValues>, 'resetField' | 'setValue'>,
  draft: CreateCustomerDraft
): void {
  form.resetField('personName');
  form.resetField('personPhone');
  form.resetField('personAddress');
  form.resetField('personNotes');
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
  const [query, setQuery] = useState('');
  const [searchState, setSearchState] = useState<SearchState | null>(null);
  const [isSearching, setIsSearching] = useState(false);
  const [activeResultIndex, setActiveResultIndex] = useState(-1);
  const [errorQuery, setErrorQuery] = useState<string | null>(null);
  const [retryToken, setRetryToken] = useState(0);

  const resetQuery = useCallback(() => {
    setQuery('');
    setSearchState(null);
    setIsSearching(false);
    setActiveResultIndex(-1);
    setErrorQuery(null);
  }, []);

  const clearResults = useCallback(() => {
    setSearchState(null);
    setIsSearching(false);
    setActiveResultIndex(-1);
    setErrorQuery(null);
  }, []);

  const selectCustomer = useCallback((customer: CustomerRecord) => {
    setSelectedCustomer(customer);
    setCustomerMode('search');
    setSearchState(null);
    setIsSearching(false);
    setActiveResultIndex(-1);
    setErrorQuery(null);
  }, []);

  const active = customerMode === 'search' && !selectedCustomer;
  const trimmedQuery = query.trim();
  const searchActive = active && trimmedQuery.length >= CUSTOMER_SEARCH_MIN_LENGTH;
  const showSearching = isSearching && searchActive;
  const searchError = searchActive && errorQuery === trimmedQuery;
  const visibleResults = useMemo(
    () => (searchActive && searchState?.query === trimmedQuery ? searchState.customers : []),
    [searchActive, searchState, trimmedQuery]
  );

  useEffect(() => {
    const trimmedQuery = query.trim();
    if (!active || trimmedQuery.length < CUSTOMER_SEARCH_MIN_LENGTH) {
      return undefined;
    }
    const controller = new AbortController();
    const timer = setTimeout(() => {
      setIsSearching(true);
      requestCustomerSearch(trimmedQuery, controller.signal)
        .then((customers) => {
          if (controller.signal.aborted) return;
          const exactMatch = findExactPhoneMatch(customers, trimmedQuery);
          if (exactMatch) {
            selectCustomer(exactMatch);
            return;
          }
          setSearchState({ query: trimmedQuery, customers });
          setErrorQuery(null);
        })
        .catch(() => {
          if (controller.signal.aborted) return;
          setSearchState(null);
          setErrorQuery(trimmedQuery);
        })
        .finally(() => {
          if (!controller.signal.aborted) setIsSearching(false);
        });
    }, CUSTOMER_SEARCH_DEBOUNCE_MS);

    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [active, query, retryToken, selectCustomer]);

  const handleQueryChange = useCallback((value: string) => {
    setQuery(value);
    setActiveResultIndex(-1);
    setErrorQuery(null);
    if (value.trim().length >= CUSTOMER_SEARCH_MIN_LENGTH) {
      setIsSearching(true);
    } else {
      setIsSearching(false);
      setSearchState(null);
    }
  }, []);

  const retrySearch = useCallback(() => {
    setErrorQuery(null);
    setIsSearching(true);
    setRetryToken((token) => token + 1);
  }, []);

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

  const restoreDraft = useCallback((mode: CustomerMode, customer: CustomerRecord | null) => {
    setCustomerMode(mode);
    setSelectedCustomer(customer);
    setQuery('');
    setSearchState(null);
    setIsSearching(false);
    setActiveResultIndex(-1);
    setErrorQuery(null);
  }, []);

  return {
    mode: resolveIntakeCustomerMode(customerMode, selectedCustomer),
    selectedCustomer,
    query,
    visibleResults,
    isSearching,
    searchActive,
    showSearching,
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
