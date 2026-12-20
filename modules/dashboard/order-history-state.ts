'use client';

import type { OrderHistoryFilters, OrderHistoryResult } from '@/modules/orders/history';

import { useCallback, useEffect, useRef, useState } from 'react';

import { isAbortError, requestJson } from '@/modules/core/lib/api-client';
import { parseOrderHistoryResult } from '@/modules/dashboard/client-contracts';

const EMPTY_FILTERS: OrderHistoryFilters = {
  q: '',
  page: 1,
};
const HISTORY_SEARCH_STATE_KEY = 'orderHistorySearch';

export type OrderHistoryTranslate = (
  key: string,
  values?: Record<string, string | number>
) => string;

export interface OrderHistoryFilterChip {
  key: string;
  label: string;
  clear: Partial<OrderHistoryFilters>;
}

export interface OrderHistoryStateOptions {
  initialResult: OrderHistoryResult;
  initialFilters?: OrderHistoryFilters;
  t: OrderHistoryTranslate;
  tRow: OrderHistoryTranslate;
}

export interface OrderHistoryState {
  result: OrderHistoryResult;
  draft: OrderHistoryFilters;
  filtersOpen: boolean;
  isLoading: boolean;
  error: string | null;
  invalidDateRange: boolean;
  dirty: boolean;
  applyDisabled: boolean;
  clearDisabled: boolean;
  hasFilters: boolean;
  activeFilterCount: number;
  activeChips: OrderHistoryFilterChip[];
  patchDraft: (patch: Partial<OrderHistoryFilters>) => void;
  setFiltersOpen: (open: boolean) => void;
  applyFilters: () => Promise<boolean>;
  clearFilters: () => Promise<boolean>;
  removeActiveFilter: (patch: Partial<OrderHistoryFilters>) => Promise<boolean>;
  retryFailedLoad: () => Promise<boolean>;
  refresh: () => Promise<boolean>;
  changePage: (page: number) => Promise<boolean>;
}

function sameFilters(a: OrderHistoryFilters, b: OrderHistoryFilters): boolean {
  return (
    a.q.trim() === b.q.trim() &&
    a.status === b.status &&
    a.source === b.source &&
    a.paymentStatus === b.paymentStatus &&
    a.driverId === b.driverId &&
    a.from === b.from &&
    a.to === b.to &&
    a.page === b.page
  );
}

function isInvalidDateRange(filters: Pick<OrderHistoryFilters, 'from' | 'to'>): boolean {
  return Boolean(filters.from && filters.to && filters.from > filters.to);
}

/** Non-PII filters persisted in the URL; free-text search stays out of URLs. */
export function buildOrderHistoryQuery(filters: OrderHistoryFilters): string {
  const params = new URLSearchParams();
  if (filters.status) params.set('status', filters.status);
  if (filters.source) params.set('source', filters.source);
  if (filters.paymentStatus) params.set('paymentStatus', filters.paymentStatus);
  if (filters.driverId) params.set('driverId', filters.driverId);
  if (filters.from) params.set('from', filters.from);
  if (filters.to) params.set('to', filters.to);
  if (filters.page > 1) params.set('page', String(filters.page));
  const query = params.toString();
  return query ? `?${query}` : '';
}

function readStoredSearch(): string {
  const state = window.history.state as Record<string, unknown> | null;
  const value = state?.[HISTORY_SEARCH_STATE_KEY];
  return typeof value === 'string' ? value : '';
}

function updateHistoryEntry(search: string, query: string) {
  const currentState = (window.history.state as Record<string, unknown> | null) ?? {};
  const nextState = { ...currentState };
  if (search) nextState[HISTORY_SEARCH_STATE_KEY] = search;
  else delete nextState[HISTORY_SEARCH_STATE_KEY];
  window.history.replaceState(
    Object.keys(nextState).length > 0 ? nextState : null,
    '',
    `${window.location.pathname}${query}`
  );
}

function scrubSearchFromUrl() {
  const url = new URL(window.location.href);
  if (!url.searchParams.has('q')) return;
  url.searchParams.delete('q');
  window.history.replaceState(window.history.state, '', `${url.pathname}${url.search}`);
}

export function useOrderHistoryState({
  initialResult,
  initialFilters,
  t,
  tRow,
}: OrderHistoryStateOptions): OrderHistoryState {
  const startingFilters = initialFilters ?? EMPTY_FILTERS;
  const [result, setResult] = useState<OrderHistoryResult>(initialResult);
  const [draft, setDraft] = useState<OrderHistoryFilters>(startingFilters);
  const [active, setActive] = useState<OrderHistoryFilters>(startingFilters);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const requestIdRef = useRef(0);
  const abortRef = useRef<AbortController | null>(null);
  const inFlightKeyRef = useRef<string | null>(null);
  const restoredRef = useRef(false);
  const failedFiltersRef = useRef<OrderHistoryFilters | null>(null);

  useEffect(() => {
    return () => {
      requestIdRef.current += 1;
      inFlightKeyRef.current = null;
      abortRef.current?.abort();
    };
  }, []);

  const load = useCallback(
    async (filters: OrderHistoryFilters): Promise<boolean> => {
      const filtersKey = JSON.stringify(filters);
      if (inFlightKeyRef.current === filtersKey) return false;
      inFlightKeyRef.current = filtersKey;
      const requestId = requestIdRef.current + 1;
      requestIdRef.current = requestId;
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      setIsLoading(true);
      setError(null);
      try {
        const historyResult = await requestJson('/api/orders/history', {
          method: 'POST',
          json: filters,
          credentials: 'same-origin',
          signal: controller.signal,
          parse: parseOrderHistoryResult,
          fallbackErrorMessage: t('loadFailed'),
        });
        if (requestIdRef.current !== requestId) return false;
        setResult(historyResult);
        setActive(filters);
        setDraft(filters);
        failedFiltersRef.current = null;
        updateHistoryEntry(filters.q, buildOrderHistoryQuery(filters));
        return true;
      } catch (loadError) {
        if (requestIdRef.current !== requestId) return false;
        if (isAbortError(loadError)) return false;
        failedFiltersRef.current = filters;
        setError(t('loadFailed'));
        return false;
      } finally {
        if (requestIdRef.current === requestId) {
          inFlightKeyRef.current = null;
          setIsLoading(false);
          if (abortRef.current === controller) abortRef.current = null;
        }
      }
    },
    [t]
  );

  useEffect(() => {
    if (restoredRef.current) return;
    scrubSearchFromUrl();
    if (active.q) {
      restoredRef.current = true;
      return;
    }
    const stored = readStoredSearch();
    if (!stored) {
      restoredRef.current = true;
      return;
    }
    const next = { ...active, q: stored };
    const timer = window.setTimeout(() => {
      restoredRef.current = true;
      void load(next);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [active, load]);

  const invalidDateRange = isInvalidDateRange(draft);
  const dirty = !sameFilters(draft, active);

  const applyFilters = async (): Promise<boolean> => {
    if (invalidDateRange) return false;
    const next = { ...draft, q: draft.q.trim(), page: 1 };
    const ok = await load(next);
    if (ok) setFiltersOpen(false);
    return ok;
  };

  const clearFilters = async (): Promise<boolean> => {
    setDraft(EMPTY_FILTERS);
    const ok = await load(EMPTY_FILTERS);
    if (ok) setFiltersOpen(false);
    return ok;
  };

  const hasFilters =
    active.q.trim().length > 0 ||
    active.status !== undefined ||
    active.source !== undefined ||
    active.paymentStatus !== undefined ||
    active.driverId !== undefined ||
    active.from !== undefined ||
    active.to !== undefined;

  const activeFilterCount = [
    active.status,
    active.source,
    active.paymentStatus,
    active.driverId,
    active.from,
    active.to,
  ].filter(Boolean).length;

  const patchDraft = (patch: Partial<OrderHistoryFilters>) => {
    setDraft((previous) => ({ ...previous, ...patch }));
  };

  const removeActiveFilter = (patch: Partial<OrderHistoryFilters>): Promise<boolean> => {
    const next = { ...active, ...patch, page: 1 };
    setDraft(next);
    return load(next);
  };

  const driverName =
    active.driverId !== undefined
      ? (result.drivers.find((driver) => driver.id === active.driverId)?.name ?? t('unknownDriver'))
      : '';

  const chipCandidates: Array<{
    key: string;
    label?: string;
    clear: Partial<OrderHistoryFilters>;
  }> = [
    {
      key: 'status',
      label: active.status !== undefined ? tRow(`status.${active.status}`) : undefined,
      clear: { status: undefined },
    },
    {
      key: 'source',
      label: active.source !== undefined ? tRow(`source.${active.source}`) : undefined,
      clear: { source: undefined },
    },
    {
      key: 'paymentStatus',
      label:
        active.paymentStatus !== undefined
          ? tRow(`paymentStatus.${active.paymentStatus}`)
          : undefined,
      clear: { paymentStatus: undefined },
    },
    {
      key: 'driverId',
      label: active.driverId !== undefined ? driverName : undefined,
      clear: { driverId: undefined },
    },
    {
      key: 'from',
      label: active.from !== undefined ? `${t('from')}: ${active.from}` : undefined,
      clear: { from: undefined },
    },
    {
      key: 'to',
      label: active.to !== undefined ? `${t('to')}: ${active.to}` : undefined,
      clear: { to: undefined },
    },
  ];
  const activeChips = chipCandidates.filter(
    (chip): chip is OrderHistoryFilterChip => chip.label !== undefined
  );

  const applyDisabled = isLoading || invalidDateRange || !dirty;
  const clearDisabled = isLoading || (!hasFilters && !dirty);

  const retryFailedLoad = async (): Promise<boolean> => {
    const ok = await load(failedFiltersRef.current ?? active);
    if (ok) setFiltersOpen(false);
    return ok;
  };

  const refresh = (): Promise<boolean> => load(active);

  const changePage = (page: number): Promise<boolean> => load({ ...active, page });

  return {
    result,
    draft,
    filtersOpen,
    isLoading,
    error,
    invalidDateRange,
    dirty,
    applyDisabled,
    clearDisabled,
    hasFilters,
    activeFilterCount,
    activeChips,
    patchDraft,
    setFiltersOpen,
    applyFilters,
    clearFilters,
    removeActiveFilter,
    retryFailedLoad,
    refresh,
    changePage,
  };
}
