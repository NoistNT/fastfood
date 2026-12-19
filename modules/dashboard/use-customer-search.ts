'use client';

import type { CustomerRecord } from '@/modules/customers/customers';
import type { Dispatch, SetStateAction } from 'react';

import { useCallback, useEffect, useState } from 'react';

import { normalizePhoneNumber } from '@/lib/phone';

const SEARCH_MIN_LENGTH = 2;
const SEARCH_DEBOUNCE_MS = 300;

interface SearchState {
  query: string;
  customers: CustomerRecord[];
}

interface UseCustomerSearchOptions {
  active: boolean;
  onSelectCustomer: (customer: CustomerRecord) => void;
}

export interface UseCustomerSearchResult {
  query: string;
  visibleResults: CustomerRecord[];
  isSearching: boolean;
  searchActive: boolean;
  showSearching: boolean;
  activeResultIndex: number;
  setActiveResultIndex: Dispatch<SetStateAction<number>>;
  handleQueryChange: (value: string) => void;
  selectCustomer: (customer: CustomerRecord) => void;
  resetQuery: () => void;
  clearResults: () => void;
}

// Kept in one place so the endpoint contract can change without touching UI state.
function requestCustomerSearch(query: string, signal: AbortSignal): Promise<Response> {
  return fetch('/api/customers/search', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query }),
    signal,
  });
}

export function useCustomerSearch({
  active,
  onSelectCustomer,
}: UseCustomerSearchOptions): UseCustomerSearchResult {
  const [query, setQuery] = useState('');
  const [searchState, setSearchState] = useState<SearchState | null>(null);
  const [isSearching, setIsSearching] = useState(false);
  const [activeResultIndex, setActiveResultIndex] = useState(-1);

  const selectCustomer = useCallback(
    (customer: CustomerRecord) => {
      setSearchState(null);
      setIsSearching(false);
      setActiveResultIndex(-1);
      onSelectCustomer(customer);
    },
    [onSelectCustomer]
  );

  useEffect(() => {
    const trimmedQuery = query.trim();
    if (!active || trimmedQuery.length < SEARCH_MIN_LENGTH) {
      return undefined;
    }
    const controller = new AbortController();
    const timer = setTimeout(() => {
      setIsSearching(true);
      requestCustomerSearch(trimmedQuery, controller.signal)
        .then((response) => (response.ok ? response.json() : Promise.reject(new Error('failed'))))
        .then((body) => {
          if (controller.signal.aborted) return;
          const customers: CustomerRecord[] = Array.isArray(body?.data?.customers)
            ? body.data.customers
            : [];
          const digits = normalizePhoneNumber(trimmedQuery);
          const exactMatch =
            digits.length > 0
              ? customers.find((customer) => customer.phoneNumber === digits)
              : undefined;
          if (exactMatch) {
            selectCustomer(exactMatch);
            return;
          }
          setSearchState({ query: trimmedQuery, customers });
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
  }, [active, query, selectCustomer]);

  const handleQueryChange = (value: string) => {
    setQuery(value);
    setActiveResultIndex(-1);
    if (value.trim().length >= SEARCH_MIN_LENGTH) {
      setIsSearching(true);
    } else {
      setIsSearching(false);
      setSearchState(null);
    }
  };

  const resetQuery = () => {
    setQuery('');
    setSearchState(null);
    setIsSearching(false);
    setActiveResultIndex(-1);
  };

  const clearResults = () => {
    setSearchState(null);
    setIsSearching(false);
    setActiveResultIndex(-1);
  };

  const trimmedQuery = query.trim();
  const searchActive = active && trimmedQuery.length >= SEARCH_MIN_LENGTH;
  const showSearching = isSearching && searchActive;
  const visibleResults =
    searchActive && searchState?.query === trimmedQuery ? searchState.customers : [];

  return {
    query,
    visibleResults,
    isSearching,
    searchActive,
    showSearching,
    activeResultIndex,
    setActiveResultIndex,
    handleQueryChange,
    selectCustomer,
    resetQuery,
    clearResults,
  };
}
