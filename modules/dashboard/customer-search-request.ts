'use client';

import type { CustomerRecord } from '@/modules/customers/types';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { requestJson } from '@/modules/core/lib/api-client';
import { parseCustomerSearchResult } from '@/modules/dashboard/client-contracts';

const CUSTOMER_SEARCH_MIN_LENGTH = 2;
const CUSTOMER_SEARCH_DEBOUNCE_MS = 300;

interface SearchState {
  query: string;
  customers: CustomerRecord[];
}

export interface CustomerSearchOptions {
  enabled?: boolean;
  /** Send the raw query text instead of the trimmed term (defaults to trimmed). */
  trimRequestQuery?: boolean;
  /** Keep the last successful results visible while a new search is pending. */
  keepPreviousResults?: boolean;
  /** Runs after a successful lookup; return true to consume the results instead of storing them. */
  onResults?: (customers: CustomerRecord[], query: string) => boolean | void;
}

export interface CustomerSearchLookup {
  query: string;
  results: CustomerRecord[];
  isSearching: boolean;
  searchActive: boolean;
  searchError: boolean;
  setQuery: (value: string) => void;
  /** Clear results, loading, and error state while keeping the query text. */
  clear: () => void;
  /** Clear results, loading, and error state and reset the query to empty. */
  reset: () => void;
  retry: () => void;
}

/** POST JSON customer lookup so free-text search terms never enter URLs/logs. */
function requestCustomerSearch(query: string, signal: AbortSignal): Promise<CustomerRecord[]> {
  return requestJson<CustomerRecord[]>('/api/customers/search', {
    method: 'POST',
    json: { query },
    signal,
    parse: parseCustomerSearchResult,
  });
}

/**
 * Shared customer lookup lifecycle: minimum two trimmed characters, a 300ms
 * debounce, abort and stale-response guards, and one loading/error/retry policy.
 */
export function useCustomerSearch({
  enabled = true,
  trimRequestQuery = true,
  keepPreviousResults = false,
  onResults,
}: CustomerSearchOptions = {}): CustomerSearchLookup {
  const [query, setQueryState] = useState('');
  const [searchState, setSearchState] = useState<SearchState | null>(null);
  const [isSearching, setIsSearching] = useState(false);
  const [errorQuery, setErrorQuery] = useState<string | null>(null);
  const [retryToken, setRetryToken] = useState(0);
  const onResultsRef = useRef(onResults);

  useEffect(() => {
    onResultsRef.current = onResults;
  }, [onResults]);

  const setQuery = useCallback((value: string) => {
    setQueryState(value);
    setErrorQuery(null);
    if (value.trim().length >= CUSTOMER_SEARCH_MIN_LENGTH) {
      setIsSearching(true);
    } else {
      setIsSearching(false);
      setSearchState(null);
    }
  }, []);

  const clear = useCallback(() => {
    setSearchState(null);
    setIsSearching(false);
    setErrorQuery(null);
  }, []);

  const reset = useCallback(() => {
    setQueryState('');
    clear();
  }, [clear]);

  const retry = useCallback(() => {
    setErrorQuery(null);
    setIsSearching(true);
    setRetryToken((token) => token + 1);
  }, []);

  const trimmedQuery = query.trim();
  const searchActive = enabled && trimmedQuery.length >= CUSTOMER_SEARCH_MIN_LENGTH;
  const results = useMemo(() => {
    if (!searchActive || !searchState) return [];
    if (keepPreviousResults || searchState.query === trimmedQuery) return searchState.customers;
    return [];
  }, [keepPreviousResults, searchActive, searchState, trimmedQuery]);
  const searchError = searchActive && errorQuery === trimmedQuery;

  useEffect(() => {
    const trimmed = query.trim();
    if (!enabled || trimmed.length < CUSTOMER_SEARCH_MIN_LENGTH) {
      return undefined;
    }
    const controller = new AbortController();
    const timer = setTimeout(() => {
      setIsSearching(true);
      requestCustomerSearch(trimRequestQuery ? trimmed : query, controller.signal)
        .then((customers) => {
          if (controller.signal.aborted) return;
          if (onResultsRef.current?.(customers, trimmed) === true) return;
          setSearchState({ query: trimmed, customers });
          setErrorQuery(null);
        })
        .catch(() => {
          if (controller.signal.aborted) return;
          setSearchState(null);
          setErrorQuery(trimmed);
        })
        .finally(() => {
          if (!controller.signal.aborted) setIsSearching(false);
        });
    }, CUSTOMER_SEARCH_DEBOUNCE_MS);

    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [enabled, query, retryToken, trimRequestQuery]);

  return {
    query,
    results,
    isSearching: isSearching && searchActive,
    searchActive,
    searchError,
    setQuery,
    clear,
    reset,
    retry,
  };
}
