'use client';

import type { OrderHistoryFilters, OrderHistoryResult } from '@/modules/orders/history';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Loader2, Search, SlidersHorizontal } from 'lucide-react';

import { Button } from '@/modules/core/ui/button';
import { Input } from '@/modules/core/ui/input';
import { useIsDesktop } from '@/modules/core/hooks/use-is-desktop';
import { MobileFilterSheet } from '@/modules/dashboard/components/mobile-filter-sheet';
import {
  OrderHistoryDateInputs,
  OrderHistoryFilterSelects,
} from '@/modules/dashboard/components/order-history-filters';
import { OrderHistoryPagination } from '@/modules/dashboard/components/order-history-pagination';
import { OrderHistoryPayouts } from '@/modules/dashboard/components/order-history-payouts';
import { OrderHistoryTable } from '@/modules/dashboard/components/order-history-table';

const EMPTY_FILTERS: OrderHistoryFilters = {
  q: '',
  page: 1,
};

interface OrderHistoryViewProps {
  initialResult: OrderHistoryResult;
}

export function OrderHistoryView({ initialResult }: OrderHistoryViewProps) {
  const t = useTranslations('Features.dashboard.orderHistory');
  const isDesktop = useIsDesktop();
  const [result, setResult] = useState<OrderHistoryResult>(initialResult);
  const [draft, setDraft] = useState<OrderHistoryFilters>(EMPTY_FILTERS);
  const [active, setActive] = useState<OrderHistoryFilters>(EMPTY_FILTERS);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const requestIdRef = useRef(0);
  const abortRef = useRef<AbortController | null>(null);
  const inFlightKeyRef = useRef<string | null>(null);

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
        const response = await fetch('/api/orders/history', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'same-origin',
          body: JSON.stringify(filters),
          signal: controller.signal,
        });
        const payload = await response.json();
        if (requestIdRef.current !== requestId) return false;
        if (!response.ok) {
          throw new Error(payload?.error?.message ?? t('loadFailed'));
        }
        setResult(payload.data as OrderHistoryResult);
        setActive(filters);
        setDraft(filters);
        return true;
      } catch (loadError) {
        if (requestIdRef.current !== requestId) return false;
        if ((loadError as Error)?.name === 'AbortError') return false;
        setError(loadError instanceof Error ? loadError.message : t('loadFailed'));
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

  const applyFilters = async () => {
    const ok = await load({ ...draft, page: 1 });
    if (ok) setFiltersOpen(false);
  };

  const clearFilters = async () => {
    setDraft(EMPTY_FILTERS);
    const ok = await load(EMPTY_FILTERS);
    if (ok) setFiltersOpen(false);
  };

  const hasFilters =
    active.q.length > 0 ||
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
    void applyFilters();
  };

  const patchDraft = (patch: Partial<OrderHistoryFilters>) => {
    setDraft((previous) => ({ ...previous, ...patch }));
  };

  const errorAlert = error ? (
    <p
      role="alert"
      className="text-sm text-destructive"
    >
      {error}
    </p>
  ) : null;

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
          <div className={isDesktop ? 'relative min-w-56 flex-1' : 'relative min-w-0 flex-1'}>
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
              disabled={isLoading}
            >
              {isLoading && <Loader2 className="size-3.5 animate-spin" />}
              {t('apply')}
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => void clearFilters()}
              disabled={isLoading}
            >
              {t('clear')}
            </Button>
          </div>
        )}
        {!filtersOpen && errorAlert}
      </form>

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
                disabled={isLoading}
              >
                {isLoading && <Loader2 className="size-3.5 animate-spin" />}
                {t('apply')}
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => void clearFilters()}
                disabled={isLoading}
              >
                {t('clear')}
              </Button>
            </div>
          </div>
        </MobileFilterSheet>
      )}

      <OrderHistoryPayouts driverTotals={result.driverTotals} />

      <div className={isLoading ? 'opacity-60' : undefined}>
        {result.orders.length === 0 ? (
          <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed bg-card/50 px-6 py-16 text-center">
            <p className="text-sm text-muted-foreground">{t('empty')}</p>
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
    </div>
  );
}
