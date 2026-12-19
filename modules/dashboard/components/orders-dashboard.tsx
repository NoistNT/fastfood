'use client';

import type { DeliveryDriverOption } from '@/modules/orders/queries';
import type { OrderDetailsPatch } from '@/modules/orders/types';

import { useCallback, useEffect, useMemo, useState } from 'react';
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
import { usePersistedValue } from '@/modules/core/hooks/use-persisted-value';
import { useIsDesktop } from '@/modules/core/hooks/use-is-desktop';
import { normalizePhoneNumber } from '@/lib/phone';
import { ActiveFilterChip } from '@/modules/dashboard/components/active-filter-chip';
import { MobileFilterSheet } from '@/modules/dashboard/components/mobile-filter-sheet';
import { OrderCard } from '@/modules/dashboard/components/order-card';
import { OrderStatusBadge } from '@/modules/orders/components/order-status-badge';
import { OrdersDayNav } from '@/modules/dashboard/components/orders-day-nav';
import { isTerminalStatus } from '@/modules/orders/helpers';
import { getOrderAttention } from '@/modules/orders/requirements';
import {
  ORDER_SOURCE,
  ORDER_STATUS,
  type DashboardOrderView,
  type OrderSource,
  type OrderStatus,
} from '@/modules/orders/types';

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

type StatusFilter = 'all' | OrderStatus;
type SourceFilter = 'all' | OrderSource;
type AttentionFilter = 'all' | 'missing_fee' | 'unassigned_driver';
type ViewMode = 'grid' | 'list';

interface BoardFilters {
  status: StatusFilter;
  source: SourceFilter;
  attention: AttentionFilter;
}

const ORDERS_VIEW_KEY = 'fastfood.orders.view';
const ACTIVE_STATUSES = [ORDER_STATUS.PENDING, ORDER_STATUS.PREPARING, ORDER_STATUS.READY] as const;

function isViewMode(value: string): value is ViewMode {
  return value === 'grid' || value === 'list';
}

function parseStatusFilter(value?: string): StatusFilter {
  return value && (Object.values(ORDER_STATUS) as string[]).includes(value)
    ? (value as StatusFilter)
    : 'all';
}

function parseSourceFilter(value?: string): SourceFilter {
  return value && (Object.values(ORDER_SOURCE) as string[]).includes(value)
    ? (value as SourceFilter)
    : 'all';
}

function parseAttentionFilter(value?: string): AttentionFilter {
  return value === 'missing_fee' || value === 'unassigned_driver' ? value : 'all';
}

function sameFilters(a: BoardFilters, b: BoardFilters) {
  return a.status === b.status && a.source === b.source && a.attention === b.attention;
}

function buildBoardFilterParams(filters: BoardFilters) {
  const params = new URLSearchParams();
  if (filters.status !== 'all') params.set('status', filters.status);
  if (filters.source !== 'all') params.set('source', filters.source);
  if (filters.attention !== 'all') params.set('attention', filters.attention);
  return params;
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
  const [overridesState, setOverridesState] = useState<{
    source: DashboardOrderView[];
    map: Record<string, OrderDetailsPatch>;
  }>({ source: orders, map: {} });
  const overrides = useMemo(
    () => (overridesState.source === orders ? overridesState.map : {}),
    [orders, overridesState]
  );
  const initialFilters = useMemo<BoardFilters>(
    () => ({
      status: parseStatusFilter(initialStatus),
      source: parseSourceFilter(initialSource),
      attention: parseAttentionFilter(initialAttention),
    }),
    [initialStatus, initialSource, initialAttention]
  );
  const [draftFilters, setDraftFilters] = useState<BoardFilters>(initialFilters);
  const [activeFilters, setActiveFilters] = useState<BoardFilters>(initialFilters);
  const [syncedFiltersKey, setSyncedFiltersKey] = useState(
    `${initialStatus ?? ''}|${initialSource ?? ''}|${initialAttention ?? ''}`
  );
  const filtersPropKey = `${initialStatus ?? ''}|${initialSource ?? ''}|${initialAttention ?? ''}`;
  if (syncedFiltersKey !== filtersPropKey) {
    setSyncedFiltersKey(filtersPropKey);
    setDraftFilters(initialFilters);
    setActiveFilters(initialFilters);
  }
  const [search, setSearch] = useState('');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [viewMode, setViewMode] = usePersistedValue<ViewMode>(ORDERS_VIEW_KEY, 'grid', isViewMode);
  const [detailsOrderId, setDetailsOrderId] = useState<string | null>(() =>
    initialOrderId && orders.some((view) => view.order.id === initialOrderId)
      ? initialOrderId
      : null
  );
  const [syncedOrderId, setSyncedOrderId] = useState(initialOrderId);
  if (syncedOrderId !== initialOrderId) {
    setSyncedOrderId(initialOrderId);
    if (initialOrderId && orders.some((view) => view.order.id === initialOrderId)) {
      setDetailsOrderId(initialOrderId);
    }
  }
  const [syncedDay, setSyncedDay] = useState(selectedDay);
  if (syncedDay !== selectedDay) {
    setSyncedDay(selectedDay);
    setDetailsOrderId(null);
  }
  const handleUpdated = useCallback(
    (id: string, patch: OrderDetailsPatch) => {
      setOverridesState((previous) => {
        const base = previous.source === orders ? previous.map : {};
        return {
          source: orders,
          map: { ...base, [id]: { ...base[id], ...patch } },
        };
      });
      const view = orders.find((candidate) => candidate.order.id === id);
      const contactName = view?.order.contactName ?? '';
      const name = contactName.trim().length > 0 ? contactName : t('unnamedCustomer');
      if (patch.status) {
        toast({ description: t('statusUpdated', { name, status: tStatus(patch.status) }) });
      }
      if (patch.paymentStatus) {
        toast({
          description: t('paymentUpdated', { name, status: tPaymentStatus(patch.paymentStatus) }),
        });
      }
    },
    [orders, t, tPaymentStatus, tStatus]
  );

  const normalizedOrders = useMemo(
    () =>
      orders.map((view) => {
        const patch = overrides[view.order.id];
        return patch ? { ...view, order: { ...view.order, ...patch } } : view;
      }),
    [orders, overrides]
  );

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    const phoneQuery = normalizePhoneNumber(search);
    return normalizedOrders
      .filter(({ order }) => {
        if (activeFilters.status !== 'all' && order.status !== activeFilters.status) return false;
        if (activeFilters.source !== 'all' && order.source !== activeFilters.source) return false;
        const attention = getOrderAttention(order);
        if (activeFilters.attention === 'missing_fee' && !attention.missingFee) return false;
        if (activeFilters.attention === 'unassigned_driver' && !attention.missingDriver) {
          return false;
        }
        if (!query) return true;
        const matchesPhone =
          phoneQuery.length >= 2 && order.contactPhone.replace(/\D/g, '').includes(phoneQuery);
        return (
          order.contactName.toLowerCase().includes(query) ||
          order.contactPhone.toLowerCase().includes(query) ||
          matchesPhone ||
          order.id.toLowerCase().includes(query) ||
          order.notes.toLowerCase().includes(query)
        );
      })
      .sort((a, b) => {
        const activeDiff =
          Number(isTerminalStatus(a.order.status)) - Number(isTerminalStatus(b.order.status));
        if (activeDiff !== 0) return activeDiff;
        const aTime = new Date(a.order.createdAt).getTime();
        const bTime = new Date(b.order.createdAt).getTime();
        return isTerminalStatus(a.order.status) ? bTime - aTime : aTime - bTime;
      });
  }, [normalizedOrders, search, activeFilters]);

  if (detailsOrderId && !filtered.some((view) => view.order.id === detailsOrderId)) {
    setDetailsOrderId(null);
  }

  const hasFilters =
    search.trim() !== '' ||
    activeFilters.status !== 'all' ||
    activeFilters.source !== 'all' ||
    activeFilters.attention !== 'all';

  const filtersDirty = !sameFilters(draftFilters, activeFilters);

  const filterQuery = useMemo(
    () => buildBoardFilterParams(activeFilters).toString(),
    [activeFilters]
  );

  const buildUrl = useCallback(
    (filters: BoardFilters, orderId: string | null) => {
      const params = new URLSearchParams();
      if (selectedDay !== todayKey) params.set('date', selectedDay);
      buildBoardFilterParams(filters).forEach((value, key) => params.set(key, value));
      if (orderId) params.set('order', orderId);
      const query = params.toString();
      return `${pathname}${query ? `?${query}` : ''}`;
    },
    [pathname, selectedDay, todayKey]
  );

  const syncUrl = useCallback(
    (filters: BoardFilters, orderId: string | null) => {
      if (typeof window === 'undefined') return;
      window.history.replaceState(null, '', buildUrl(filters, orderId));
    },
    [buildUrl]
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const urlOrderId = new URLSearchParams(window.location.search).get('order');
    if (detailsOrderId) {
      if (urlOrderId !== detailsOrderId) syncUrl(activeFilters, detailsOrderId);
      return;
    }
    if (urlOrderId) syncUrl(activeFilters, null);
  }, [activeFilters, detailsOrderId, syncUrl]);

  const applyDraftFilters = () => {
    if (!filtersDirty) return;
    setActiveFilters(draftFilters);
    syncUrl(draftFilters, detailsOrderId);
    setFiltersOpen(false);
  };

  const clearFilters = () => {
    const cleared: BoardFilters = { status: 'all', source: 'all', attention: 'all' };
    setDraftFilters(cleared);
    setActiveFilters(cleared);
    setSearch('');
    syncUrl(cleared, detailsOrderId);
    setFiltersOpen(false);
  };

  const applyFilterPatch = (patch: Partial<BoardFilters>) => {
    const next = { ...activeFilters, ...patch };
    setDraftFilters(next);
    setActiveFilters(next);
    syncUrl(next, detailsOrderId);
  };

  const activeFilterCount = [
    activeFilters.status,
    activeFilters.source,
    activeFilters.attention,
  ].filter((value) => value !== 'all').length;

  const activeChips = [
    activeFilters.status !== 'all'
      ? {
          key: 'status' as const,
          label: tStatus(activeFilters.status),
          clear: { status: 'all' as const },
        }
      : null,
    activeFilters.source !== 'all'
      ? {
          key: 'source' as const,
          label: tSource(activeFilters.source),
          clear: { source: 'all' as const },
        }
      : null,
    activeFilters.attention !== 'all'
      ? {
          key: 'attention' as const,
          label: t(`attention.${activeFilters.attention}`),
          clear: { attention: 'all' as const },
        }
      : null,
  ].filter((chip): chip is NonNullable<typeof chip> => chip !== null);

  const selectWidth = isDesktop ? undefined : 'w-full';

  const filterControls = (
    <>
      <Select
        value={draftFilters.status}
        onChange={(event) =>
          setDraftFilters((previous) => ({
            ...previous,
            status: event.target.value as StatusFilter,
          }))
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
          setDraftFilters((previous) => ({
            ...previous,
            source: event.target.value as SourceFilter,
          }))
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
          setDraftFilters((previous) => ({
            ...previous,
            attention: event.target.value as AttentionFilter,
          }))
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

  const activeOrders = filtered.filter(({ order }) => !isTerminalStatus(order.status));
  const finishedOrders = filtered.filter(({ order }) => isTerminalStatus(order.status));
  const isTerminalFilter = activeFilters.status !== 'all' && isTerminalStatus(activeFilters.status);
  const nowMs = new Date(now).getTime();
  const formatAge = (createdAt: Date) => {
    const minutes = Math.max(0, Math.floor((nowMs - new Date(createdAt).getTime()) / 60_000));
    if (minutes < 60) return t('ageMinutes', { minutes });
    const hours = Math.floor(minutes / 60);
    const rest = minutes % 60;
    return rest ? t('ageHoursMinutes', { hours, minutes: rest }) : t('ageHours', { hours });
  };

  const handleDetailsOpenChange = useCallback(
    (id: string, open: boolean) => {
      if (open) {
        setDetailsOrderId(id);
        syncUrl(activeFilters, id);
        return;
      }
      if (detailsOrderId === id) {
        setDetailsOrderId(null);
        syncUrl(activeFilters, null);
      }
    },
    [activeFilters, detailsOrderId, syncUrl]
  );

  const handleSearchChange = (value: string) => {
    setSearch(value);
  };

  const renderCard = (view: DashboardOrderView, layout: 'grid' | 'list', ageLabel?: string) => (
    <OrderCard
      key={view.order.id}
      view={view}
      drivers={drivers}
      layout={layout}
      ageLabel={ageLabel}
      detailsOpen={detailsOrderId === view.order.id}
      onDetailsOpenChange={handleDetailsOpenChange}
      onUpdated={handleUpdated}
    />
  );

  const renderCards = (views: typeof filtered, layout: 'grid' | 'list', withAge = false) =>
    layout === 'grid' ? (
      <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,340px),1fr))] gap-4">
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
        {ACTIVE_STATUSES.map((status) => {
          const laneOrders = activeOrders.filter(({ order }) => order.status === status);
          return (
            <section
              key={status}
              aria-label={tStatus(status)}
              className="space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-card/60 px-3 py-2">
                <div className="flex items-center gap-2">
                  <OrderStatusBadge status={status} />
                  <span className="font-mono text-xs text-muted-foreground">
                    {laneOrders.length}
                  </span>
                </div>
                {laneOrders.length > 0 && (
                  <span className="font-mono text-xs text-muted-foreground">
                    {t('oldestWaiting', {
                      age: formatAge(laneOrders[0].order.createdAt),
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
          );
        })}
      </div>
    );

  const completedCount = finishedOrders.filter(
    ({ order }) => order.status === ORDER_STATUS.COMPLETED
  ).length;
  const cancelledCount = finishedOrders.length - completedCount;
  const oldestFinished = finishedOrders.reduce<DashboardOrderView | null>((oldest, view) => {
    if (!oldest) return view;
    return new Date(view.order.createdAt).getTime() < new Date(oldest.order.createdAt).getTime()
      ? view
      : oldest;
  }, null);

  const finishedSection = finishedOrders.length > 0 && (
    <details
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
        {oldestFinished && (
          <span className="font-mono text-xs font-normal">
            {t('oldestFinished', { age: formatAge(oldestFinished.order.createdAt) })}
          </span>
        )}
      </summary>
      <div className="border-t p-3">
        {renderCards(finishedOrders, isLaneGrid ? 'grid' : 'list', true)}
      </div>
    </details>
  );

  return (
    <div className="flex h-full flex-1 flex-col">
      <div className="mb-4 flex flex-col gap-3 sm:mb-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-2xl font-semibold tracking-tight">{t('title')}</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {t('subtitle', { count: filtered.length })}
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
            filterQuery={filterQuery}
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
              onChange={(event) => handleSearchChange(event.target.value)}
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
                onRemove={() => applyFilterPatch(chip.clear)}
              />
            ))}
          </div>
        )}
      </div>

      {filtered.length === 0 ? (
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
