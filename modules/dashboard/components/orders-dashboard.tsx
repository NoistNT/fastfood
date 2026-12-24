'use client';

import type { DeliveryDriverOption } from '@/modules/orders/queries';
import type { DashboardOrderView, OrderDetailsPatch } from '@/modules/orders/types';

import { useCallback, useEffect, useRef } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useTranslations } from 'next-intl';
import {
  ChevronRight,
  History,
  LayoutGrid,
  List,
  Plus,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';

import { toast } from '@/modules/core/hooks/use-toast';
import { Button } from '@/modules/core/ui/button';
import { Input } from '@/modules/core/ui/input';
import { Select } from '@/modules/core/ui/select';
import { useIsDesktop } from '@/modules/core/hooks/use-is-desktop';
import { ActiveFilterChip } from '@/modules/dashboard/components/active-filter-chip';
import { MobileFilterSheet } from '@/modules/dashboard/components/mobile-filter-sheet';
import { OrderCard } from '@/modules/dashboard/components/order-card';
import { OrderStatusBadge } from '@/modules/orders/components/order-status-badge';
import { OrdersDayNav } from '@/modules/dashboard/components/orders-day-nav';
import {
  useOrdersBoardState,
  type OrdersBoardAttentionFilter,
  type OrdersBoardSourceFilter,
  type OrdersBoardStatusFilter,
} from '@/modules/dashboard/orders-board-state';
import { ORDER_SOURCE, ORDER_STATUS } from '@/modules/orders/types';

interface Props {
  orders: DashboardOrderView[];
  drivers: DeliveryDriverOption[];
  isAdmin: boolean;
  selectedDay: string;
  todayKey: string;
  initialStatus?: string;
  initialSource?: string;
  initialAttention?: string;
  initialOrderId?: string;
  now: string;
}

export default function OrdersDashboard({
  orders,
  drivers,
  isAdmin,
  selectedDay,
  todayKey,
  initialStatus,
  initialSource,
  initialAttention,
  initialOrderId,
  now,
}: Props) {
  const pathname = usePathname();
  const isDesktop = useIsDesktop();
  const t = useTranslations('Features.dashboard.orders');
  const tStatus = useTranslations('Features.dashboard.table.row.status');
  const tSource = useTranslations('Features.dashboard.table.row.source');
  const tPaymentStatus = useTranslations('Features.dashboard.table.row.paymentStatus');
  const {
    draftFilters,
    activeFilters,
    activeChips,
    activeFilterCount,
    hasFilters,
    filtersDirty,
    search,
    filtersOpen,
    viewMode,
    detailsOrderId,
    filteredOrders,
    activeOrders,
    finishedOrders,
    lanes,
    isTerminalFilter,
    completedCount,
    cancelledCount,
    oldestFinishedAge,
    formatAge,
    isAgeStale,
    updateDraftFilters,
    setSearch,
    setFiltersOpen,
    setViewMode,
    applyDraftFilters,
    clearFilters,
    applyFilterPatch,
    handleDetailsOpenChange,
    handleUpdated,
  } = useOrdersBoardState({
    orders,
    selectedDay,
    todayKey,
    initialStatus,
    initialSource,
    initialAttention,
    initialOrderId,
    now,
    pathname,
    t,
    tStatus,
    tSource,
    tPaymentStatus,
    notify: toast,
  });

  const focusAfterMoveRef = useRef<string | null>(null);
  const boardHeadingRef = useRef<HTMLHeadingElement>(null);
  const finishedSectionRef = useRef<HTMLDetailsElement>(null);
  const handleCardUpdated = useCallback(
    (id: string, patch: OrderDetailsPatch) => {
      if (patch.status && detailsOrderId === null) focusAfterMoveRef.current = id;
      handleUpdated(id, patch);
    },
    [detailsOrderId, handleUpdated]
  );

  useEffect(() => {
    const id = focusAfterMoveRef.current;
    if (!id) return;
    focusAfterMoveRef.current = null;
    const article = Array.from(document.querySelectorAll<HTMLElement>('[data-order-id]')).find(
      (element) => element.dataset.orderId === id
    );
    if (article) {
      const details = article.closest('details');
      if (details && !details.open) details.open = true;
      article.focus();
      if (document.activeElement === article) return;
    }
    const summary = finishedSectionRef.current?.querySelector('summary');
    if (summary instanceof HTMLElement) {
      summary.focus();
      return;
    }
    boardHeadingRef.current?.focus();
  });

  const selectWidth = isDesktop ? undefined : 'w-full';

  const filterControls = (
    <>
      <Select
        value={draftFilters.status}
        onChange={(event) =>
          updateDraftFilters({ status: event.target.value as OrdersBoardStatusFilter })
        }
        aria-label={t('statusFilter')}
        className={selectWidth}
      >
        <option value="all">{t('allStatuses')}</option>
        {Object.values(ORDER_STATUS).map((status) => (
          <option
            key={status}
            value={status}
          >
            {tStatus(status)}
          </option>
        ))}
      </Select>
      <Select
        value={draftFilters.source}
        onChange={(event) =>
          updateDraftFilters({ source: event.target.value as OrdersBoardSourceFilter })
        }
        aria-label={t('sourceFilter')}
        className={selectWidth}
      >
        <option value="all">{t('allSources')}</option>
        {Object.values(ORDER_SOURCE).map((source) => (
          <option
            key={source}
            value={source}
          >
            {tSource(source)}
          </option>
        ))}
      </Select>
      <Select
        value={draftFilters.attention}
        onChange={(event) =>
          updateDraftFilters({
            attention: event.target.value as OrdersBoardAttentionFilter,
          })
        }
        aria-label={t('attentionFilter')}
        className={selectWidth}
      >
        <option value="all">{t('allAttention')}</option>
        <option value="missing_fee">{t('attention.missing_fee')}</option>
        <option value="unassigned_driver">{t('attention.unassigned_driver')}</option>
      </Select>
      <div className={isDesktop ? '' : 'grid w-full'}>
        <Button
          type="button"
          size="sm"
          onClick={applyDraftFilters}
          disabled={!filtersDirty}
        >
          {t('apply')}
        </Button>
      </div>
      {(hasFilters || filtersDirty) && (
        <div className={isDesktop ? '' : 'grid w-full'}>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={clearFilters}
          >
            <X
              className="mr-1 h-3.5 w-3.5"
              aria-hidden="true"
            />
            {t('clearFilters')}
          </Button>
        </div>
      )}
    </>
  );

  const renderCard = (view: DashboardOrderView, layout: 'grid' | 'list', ageLabel?: string) => (
    <OrderCard
      key={view.order.id}
      view={view}
      drivers={drivers}
      layout={layout}
      ageLabel={ageLabel}
      ageStale={ageLabel ? isAgeStale(view.order.createdAt) : false}
      detailsOpen={detailsOrderId === view.order.id}
      onDetailsOpenChange={handleDetailsOpenChange}
      onUpdated={handleCardUpdated}
    />
  );

  const renderCards = (views: DashboardOrderView[], layout: 'grid' | 'list', withAge = false) =>
    layout === 'grid' ? (
      <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,340px),1fr))] items-start gap-4">
        {views.map((view) =>
          renderCard(view, 'grid', withAge ? formatAge(view.order.createdAt) : undefined)
        )}
      </div>
    ) : (
      <div className="flex flex-col gap-3">
        {views.map((view) =>
          renderCard(view, 'list', withAge ? formatAge(view.order.createdAt) : undefined)
        )}
      </div>
    );

  const noActiveBlock = (
    <div className="flex flex-1 flex-col items-center justify-center gap-3 rounded-xl border border-dashed bg-card/50 px-6 py-10 text-center">
      <p className="text-sm text-muted-foreground">{t('noActiveOrders')}</p>
      <Button
        asChild
        size="sm"
      >
        <Link href="/dashboard/orders/new">
          <Plus
            className="mr-1.5 h-4 w-4"
            aria-hidden="true"
          />
          {t('newOrder')}
        </Link>
      </Button>
    </div>
  );

  const isLaneGrid = isDesktop && viewMode === 'grid';
  const lanesSection =
    activeOrders.length === 0 ? (
      noActiveBlock
    ) : (
      <div className={isLaneGrid ? 'grid gap-4 lg:grid-cols-2 xl:grid-cols-3' : 'space-y-4'}>
        {lanes.map(({ status, orders: laneOrders, oldestAge }) => (
          <section
            key={status}
            aria-label={tStatus(status)}
            className="space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-card/60 px-3 py-2">
              <h2 className="flex items-center gap-2">
                <OrderStatusBadge status={status} />
                <span className="font-mono text-xs text-muted-foreground">{laneOrders.length}</span>
              </h2>
              {oldestAge !== null && (
                <span className="text-xs text-muted-foreground">
                  {t.rich('oldestWaiting', {
                    age: oldestAge,
                    mono: (chunks) => <span className="font-mono">{chunks}</span>,
                  })}
                </span>
              )}
            </div>
            {laneOrders.length === 0 ? (
              <p className="rounded-lg border border-dashed px-3 py-6 text-center text-xs text-muted-foreground">
                {t('laneEmpty')}
              </p>
            ) : isLaneGrid ? (
              <div className="space-y-3">
                {laneOrders.map((view) =>
                  renderCard(view, 'grid', formatAge(view.order.createdAt))
                )}
              </div>
            ) : (
              <div className="flex flex-col gap-3">
                {laneOrders.map((view) =>
                  renderCard(view, 'list', formatAge(view.order.createdAt))
                )}
              </div>
            )}
          </section>
        ))}
      </div>
    );

  const finishedSection = finishedOrders.length > 0 && (
    <details
      ref={finishedSectionRef}
      className="group rounded-xl border bg-card/50"
      open={activeOrders.length === 0 ? true : undefined}
    >
      <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground [&::-webkit-details-marker]:hidden">
        <span className="flex items-center gap-2">
          <ChevronRight
            className="size-4 transition-transform group-open:rotate-90"
            aria-hidden="true"
          />
          {t('finishedCounts', {
            total: finishedOrders.length,
            completed: completedCount,
            cancelled: cancelledCount,
          })}
        </span>
        {oldestFinishedAge !== null && (
          <span className="text-xs font-normal">
            {t.rich('oldestFinished', {
              age: oldestFinishedAge,
              mono: (chunks) => <span className="font-mono">{chunks}</span>,
            })}
          </span>
        )}
      </summary>
      <div className={`border-t py-3 ${isLaneGrid ? 'px-3' : 'px-0'}`}>
        {renderCards(finishedOrders, isLaneGrid ? 'grid' : 'list', true)}
      </div>
    </details>
  );

  return (
    <div className="flex h-full flex-1 flex-col">
      <div className="mb-4 flex flex-col gap-3 sm:mb-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h1
              ref={boardHeadingRef}
              tabIndex={-1}
              className="text-2xl font-semibold tracking-tight focus-visible:outline-hidden"
            >
              {t('title')}
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {t('subtitle', { count: filteredOrders.length })}
            </p>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {t('boardBreakdown', {
                active: activeOrders.length,
                finished: finishedOrders.length,
              })}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {isAdmin && (
              <Button
                asChild
                variant="outline"
                size="sm"
              >
                <Link href="/dashboard/orders/history">
                  <History
                    className="size-4"
                    aria-hidden="true"
                  />
                  {t('historyLink')}
                </Link>
              </Button>
            )}
            <Button asChild>
              <Link href="/dashboard/orders/new">
                <Plus
                  className="mr-1.5 h-4 w-4"
                  aria-hidden="true"
                />
                {t('newOrder')}
              </Link>
            </Button>
          </div>
        </div>
        <div>
          <OrdersDayNav
            selectedDay={selectedDay}
            todayKey={todayKey}
            isAdmin={isAdmin}
            filters={activeFilters}
          />
        </div>
      </div>

      <div className="mb-5 space-y-2">
        <div className="flex flex-wrap items-center gap-2 rounded-xl border bg-card p-2">
          <div className="relative min-w-0 flex-1">
            <Search
              className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder={isDesktop ? t('searchPlaceholder') : t('searchPlaceholderShort')}
              aria-label={t('searchPlaceholder')}
              className="pl-8"
            />
          </div>
          {isDesktop ? (
            <div className="flex flex-wrap items-center gap-2">{filterControls}</div>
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
          <div
            role="group"
            aria-label={t('viewToggle')}
            className="ml-auto hidden items-center rounded-md border bg-card p-0.5 lg:inline-flex"
          >
            <Button
              type="button"
              variant={viewMode === 'grid' ? 'default' : 'ghost'}
              size="icon-sm"
              aria-label={t('viewGrid')}
              aria-pressed={viewMode === 'grid'}
              onClick={() => setViewMode('grid')}
            >
              <LayoutGrid
                className="size-4"
                aria-hidden="true"
              />
            </Button>
            <Button
              type="button"
              variant={viewMode === 'list' ? 'default' : 'ghost'}
              size="icon-sm"
              aria-label={t('viewList')}
              aria-pressed={viewMode === 'list'}
              onClick={() => setViewMode('list')}
            >
              <List
                className="size-4"
                aria-hidden="true"
              />
            </Button>
          </div>
        </div>
        {activeChips.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            {activeChips.map((chip) => (
              <ActiveFilterChip
                key={chip.key}
                label={chip.label}
                removeLabel={t('removeFilter', { filter: chip.label })}
                onRemove={() => applyFilterPatch(chip.resetPatch)}
              />
            ))}
          </div>
        )}
      </div>

      {filteredOrders.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-3 rounded-xl border border-dashed bg-card/50 px-6 py-16 text-center">
          <p className="text-sm text-muted-foreground">
            {hasFilters ? t('noMatches') : t('noOrdersDay')}
          </p>
          {hasFilters ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={clearFilters}
            >
              {t('clearFilters')}
            </Button>
          ) : (
            <Button
              asChild
              size="sm"
            >
              <Link href="/dashboard/orders/new">
                <Plus
                  className="mr-1.5 h-4 w-4"
                  aria-hidden="true"
                />
                {t('newOrder')}
              </Link>
            </Button>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {!isTerminalFilter && lanesSection}
          {finishedSection}
        </div>
      )}

      <MobileFilterSheet
        open={filtersOpen}
        onOpenChange={setFiltersOpen}
        title={t('filters')}
      >
        <div className="space-y-3">{filterControls}</div>
      </MobileFilterSheet>
    </div>
  );
}
