'use client';

import type { OrderHistoryFilters, OrderHistoryResult } from '@/modules/orders/history';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Loader2, Search, SlidersHorizontal } from 'lucide-react';

import { Button } from '@/modules/core/ui/button';
import { Input } from '@/modules/core/ui/input';
import { useIsDesktop } from '@/modules/core/hooks/use-is-desktop';
import { isAbortError, requestJson } from '@/modules/core/lib/api-client';
import { parseOrderHistoryResult } from '@/modules/dashboard/client-contracts';
import { ActiveFilterChip } from '@/modules/dashboard/components/active-filter-chip';
import { MobileFilterSheet } from '@/modules/dashboard/components/mobile-filter-sheet';
import {
  OrderHistoryDateInputs,
  OrderHistoryFilterSelects,
  isInvalidDateRange,
} from '@/modules/dashboard/components/order-history-filters';
import { OrderHistoryPagination } from '@/modules/dashboard/components/order-history-pagination';
import { OrderHistoryPayouts } from '@/modules/dashboard/components/order-history-payouts';
import { OrderHistoryTable } from '@/modules/dashboard/components/order-history-table';

const EMPTY_FILTERS: OrderHistoryFilters = {
  q: '',
  page: 1,
};
const HISTORY_SEARCH_STATE_KEY = 'orderHistorySearch';

interface OrderHistoryViewProps {
  initialResult: OrderHistoryResult;
  initialFilters?: OrderHistoryFilters;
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

export function OrderHistoryView({ initialResult, initialFilters }: OrderHistoryViewProps) {
  const t = useTranslations('Features.dashboard.orderHistory');
  const tRow = useTranslations('Features.dashboard.table.row');
  const isDesktop = useIsDesktop();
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

  const applyFilters = async () => {
    if (invalidDateRange) return;
    const next = { ...draft, q: draft.q.trim(), page: 1 };
    const ok = await load(next);
    if (ok) setFiltersOpen(false);
  };

  const clearFilters = async () => {
    setDraft(EMPTY_FILTERS);
    const ok = await load(EMPTY_FILTERS);
    if (ok) setFiltersOpen(false);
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

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (invalidDateRange) return;
    void applyFilters();
  };

  const patchDraft = (patch: Partial<OrderHistoryFilters>) => {
    setDraft((previous) => ({ ...previous, ...patch }));
  };

  const removeActiveFilter = (patch: Partial<OrderHistoryFilters>) => {
    const next = { ...active, ...patch, page: 1 };
    setDraft(next);
    void load(next);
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
    (chip): chip is { key: string; label: string; clear: Partial<OrderHistoryFilters> } =>
      chip.label !== undefined
  );

  const applyDisabled = isLoading || invalidDateRange || !dirty;
  const clearDisabled = isLoading || (!hasFilters && !dirty);

  const retryFailedLoad = async () => {
    const ok = await load(failedFiltersRef.current ?? active);
    if (ok) setFiltersOpen(false);
  };

  const errorAlert = error ? (
    <div
      role="alert"
      className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive"
    >
      <span>{t('staleResults', { message: error })}</span>
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() => void retryFailedLoad()}
        disabled={isLoading}
      >
        {t('retry')}
      </Button>
    </div>
  ) : null;

  const payouts = (
    <div className={isLoading ? 'opacity-60' : undefined}>
      <OrderHistoryPayouts driverTotals={result.driverTotals} />
    </div>
  );

  return (
    <div
      className="space-y-6"
      aria-busy={isLoading}
    >
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{t('title')}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{t('description')}</p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="space-y-3 rounded-xl border bg-card p-3"
      >
        <div className="flex flex-wrap items-center gap-2">
          <div
            className={
              isDesktop
                ? 'relative min-w-56 flex-1'
                : 'relative min-w-0 flex-1 basis-full sm:basis-0'
            }
          >
            <Search
              className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              type="search"
              value={draft.q}
              onChange={(event) => patchDraft({ q: event.target.value })}
              placeholder={t('searchPlaceholder')}
              aria-label={t('searchPlaceholder')}
              className="pl-8"
            />
          </div>
          {!isDesktop && (
            <Button
              type="submit"
              variant="outline"
              disabled={applyDisabled}
            >
              {isLoading && (
                <Loader2
                  className="size-3.5 animate-spin"
                  aria-hidden="true"
                />
              )}
              {t('searchAction')}
            </Button>
          )}
          {isDesktop ? (
            <OrderHistoryFilterSelects
              draft={draft}
              drivers={result.drivers}
              fullWidth={!isDesktop}
              patchDraft={patchDraft}
            />
          ) : (
            <Button
              type="button"
              variant="outline"
              onClick={() => setFiltersOpen(true)}
            >
              <SlidersHorizontal
                className="size-4"
                aria-hidden="true"
              />
              {t('filters')}
              {activeFilterCount > 0 && (
                <span className="font-mono text-xs">({activeFilterCount})</span>
              )}
            </Button>
          )}
        </div>

        {isDesktop && (
          <div className="flex flex-wrap items-end gap-2">
            <OrderHistoryDateInputs
              draft={draft}
              patchDraft={patchDraft}
            />
            <Button
              type="submit"
              size="sm"
              disabled={applyDisabled}
            >
              {isLoading && <Loader2 className="size-3.5 animate-spin" />}
              {t('apply')}
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => void clearFilters()}
              disabled={clearDisabled}
            >
              {t('clear')}
            </Button>
          </div>
        )}
      </form>

      {activeChips.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          {activeChips.map((chip) => (
            <ActiveFilterChip
              key={chip.key}
              label={chip.label}
              removeLabel={t('removeFilter', { filter: chip.label })}
              onRemove={() => removeActiveFilter(chip.clear)}
              disabled={isLoading}
            />
          ))}
        </div>
      )}

      {!isDesktop && (
        <MobileFilterSheet
          open={filtersOpen}
          onOpenChange={setFiltersOpen}
          title={t('filters')}
        >
          <div className="space-y-3">
            <div className="grid gap-2 sm:grid-cols-2">
              <OrderHistoryFilterSelects
                draft={draft}
                drivers={result.drivers}
                fullWidth={!isDesktop}
                patchDraft={patchDraft}
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <OrderHistoryDateInputs
                draft={draft}
                patchDraft={patchDraft}
              />
            </div>
            {filtersOpen && errorAlert}
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                size="sm"
                onClick={() => void applyFilters()}
                disabled={applyDisabled}
              >
                {isLoading && <Loader2 className="size-3.5 animate-spin" />}
                {t('apply')}
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => void clearFilters()}
                disabled={clearDisabled}
              >
                {t('clear')}
              </Button>
            </div>
          </div>
        </MobileFilterSheet>
      )}

      {error && !filtersOpen && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive"
        >
          <span>{t('staleResults', { message: error })}</span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void retryFailedLoad()}
            disabled={isLoading}
          >
            {t('retry')}
          </Button>
        </div>
      )}

      {isDesktop && payouts}

      <div className={isLoading ? 'opacity-60' : undefined}>
        {result.orders.length === 0 ? (
          <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed bg-card/50 px-6 py-16 text-center">
            <p className="text-sm text-muted-foreground">
              {hasFilters ? t('empty') : t('emptyNoOrders')}
            </p>
            {hasFilters ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void clearFilters()}
                disabled={isLoading}
              >
                {t('clear')}
              </Button>
            ) : (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void load(active)}
                disabled={isLoading}
              >
                {t('refresh')}
              </Button>
            )}
          </div>
        ) : (
          <OrderHistoryTable orders={result.orders} />
        )}
      </div>

      <OrderHistoryPagination
        page={result.page}
        totalPages={result.totalPages}
        total={result.total}
        isLoading={isLoading}
        onPageChange={(page) => void load({ ...active, page })}
      />

      {!isDesktop && payouts}
    </div>
  );
}
