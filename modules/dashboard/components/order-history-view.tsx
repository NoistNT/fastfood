'use client';

import type { OrderHistoryFilters, OrderHistoryResult } from '@/modules/orders/history';

import { useTranslations } from 'next-intl';
import { Loader2, Search, SlidersHorizontal } from 'lucide-react';

import { Button } from '@/modules/core/ui/button';
import { Input } from '@/modules/core/ui/input';
import { useIsDesktop } from '@/modules/core/hooks/use-is-desktop';
import { ActiveFilterChip } from '@/modules/dashboard/components/active-filter-chip';
import { MobileFilterSheet } from '@/modules/dashboard/components/mobile-filter-sheet';
import {
  OrderHistoryDateInputs,
  OrderHistoryFilterSelects,
} from '@/modules/dashboard/components/order-history-filters';
import { OrderHistoryPagination } from '@/modules/dashboard/components/order-history-pagination';
import { OrderHistoryPayouts } from '@/modules/dashboard/components/order-history-payouts';
import { OrderHistoryTable } from '@/modules/dashboard/components/order-history-table';
import { useOrderHistoryState } from '@/modules/dashboard/order-history-state';

interface OrderHistoryViewProps {
  initialResult: OrderHistoryResult;
  initialFilters?: OrderHistoryFilters;
  now?: string;
}

export function OrderHistoryView({ initialResult, initialFilters, now }: OrderHistoryViewProps) {
  const t = useTranslations('Features.dashboard.orderHistory');
  const tRow = useTranslations('Features.dashboard.table.row');
  const isDesktop = useIsDesktop();
  const {
    result,
    draft,
    filtersOpen,
    isLoading,
    error,
    invalidDateRange,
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
  } = useOrderHistoryState({ initialResult, initialFilters, t, tRow });

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void applyFilters();
  };

  const errorAlert = error ? (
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
              invalid={invalidDateRange}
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
              onRemove={() => void removeActiveFilter(chip.clear)}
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
                invalid={invalidDateRange}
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

      {!filtersOpen && errorAlert}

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
                onClick={() => void refresh()}
                disabled={isLoading}
              >
                {t('refresh')}
              </Button>
            )}
          </div>
        ) : (
          <OrderHistoryTable
            orders={result.orders}
            now={now}
          />
        )}
      </div>

      <OrderHistoryPagination
        page={result.page}
        totalPages={result.totalPages}
        total={result.total}
        isLoading={isLoading}
        onPageChange={(page) => void changePage(page)}
      />

      {!isDesktop && payouts}
    </div>
  );
}
