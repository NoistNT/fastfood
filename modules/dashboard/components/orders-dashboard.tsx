'use client';

import type { DeliveryDriverOption } from '@/modules/orders/queries';
import type { OrderDetailsPatch } from '@/modules/orders/components/order-details-dialog';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { ChevronRight, LayoutGrid, List, Plus, Search, SlidersHorizontal, X } from 'lucide-react';

import { Button } from '@/modules/core/ui/button';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/modules/core/ui/sheet';
import { Input } from '@/modules/core/ui/input';
import { usePersistedValue } from '@/modules/core/hooks/use-persisted-value';
import { useIsDesktop } from '@/modules/core/hooks/use-is-desktop';
import { normalizePhoneNumber } from '@/lib/phone';
import { OrderCard } from '@/modules/dashboard/components/order-card';
import { OrderStatusBadge } from '@/modules/orders/components/order-status-badge';
import { OrdersDayNav } from '@/modules/dashboard/components/orders-day-nav';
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
  now: string;
}

type StatusFilter = 'all' | OrderStatus;
type SourceFilter = 'all' | OrderSource;
type AttentionFilter = 'all' | 'missing_fee' | 'unassigned_driver';
type ViewMode = 'grid' | 'list';

const ORDERS_VIEW_KEY = 'fastfood.orders.view';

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

export default function OrdersDashboard({
  orders,
  drivers,
  isAdmin,
  selectedDay,
  todayKey,
  initialStatus,
  initialSource,
  initialAttention,
  now,
}: Props) {
  const pathname = usePathname();
  const isDesktop = useIsDesktop();
  const t = useTranslations('Features.dashboard.orders');
  const tStatus = useTranslations('Features.dashboard.table.row.status');
  const tSource = useTranslations('Features.dashboard.table.row.source');
  const [overridesState, setOverridesState] = useState<{
    source: DashboardOrderView[];
    map: Record<string, OrderDetailsPatch>;
  }>({ source: orders, map: {} });
  const overrides = useMemo(
    () => (overridesState.source === orders ? overridesState.map : {}),
    [orders, overridesState]
  );
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>(parseStatusFilter(initialStatus));
  const [sourceFilter, setSourceFilter] = useState<SourceFilter>(parseSourceFilter(initialSource));
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [attentionFilter, setAttentionFilter] = useState<AttentionFilter>(
    parseAttentionFilter(initialAttention)
  );
  const [viewMode, setViewMode] = usePersistedValue<ViewMode>(ORDERS_VIEW_KEY, 'grid', isViewMode);

  const handleUpdated = (id: string, patch: OrderDetailsPatch) => {
    setOverridesState((previous) => {
      const base = previous.source === orders ? previous.map : {};
      return {
        source: orders,
        map: { ...base, [id]: { ...base[id], ...patch } },
      };
    });
  };

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    const phoneQuery = normalizePhoneNumber(search);
    return orders
      .map((view) => ({
        ...view,
        order: { ...view.order, ...(overrides[view.order.id] ?? {}) },
      }))
      .filter(({ order }) => {
        const terminal =
          order.status === ORDER_STATUS.COMPLETED || order.status === ORDER_STATUS.CANCELLED;
        if (statusFilter !== 'all' && order.status !== statusFilter) return false;
        if (sourceFilter !== 'all' && order.source !== sourceFilter) return false;
        if (
          attentionFilter === 'missing_fee' &&
          !(order.orderType === 'delivery' && order.deliveryFee === null && !terminal)
        ) {
          return false;
        }
        if (
          attentionFilter === 'unassigned_driver' &&
          !(order.orderType === 'delivery' && !order.deliveredBy && !terminal)
        ) {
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
        const terminal = (status: OrderStatus) =>
          status === ORDER_STATUS.COMPLETED || status === ORDER_STATUS.CANCELLED;
        const activeDiff = Number(terminal(a.order.status)) - Number(terminal(b.order.status));
        if (activeDiff !== 0) return activeDiff;
        const aTime = new Date(a.order.createdAt).getTime();
        const bTime = new Date(b.order.createdAt).getTime();
        return terminal(a.order.status) ? bTime - aTime : aTime - bTime;
      });
  }, [orders, overrides, search, statusFilter, sourceFilter, attentionFilter]);

  const hasFilters =
    search.trim() !== '' ||
    statusFilter !== 'all' ||
    sourceFilter !== 'all' ||
    attentionFilter !== 'all';

  const filterQuery = useMemo(() => {
    const params = new URLSearchParams();
    if (statusFilter !== 'all') params.set('status', statusFilter);
    if (sourceFilter !== 'all') params.set('source', sourceFilter);
    if (attentionFilter !== 'all') params.set('attention', attentionFilter);
    return params.toString();
  }, [statusFilter, sourceFilter, attentionFilter]);

  const syncUrl = (next: {
    status?: StatusFilter;
    source?: SourceFilter;
    attention?: AttentionFilter;
  }) => {
    const params = new URLSearchParams();
    if (selectedDay !== todayKey) params.set('date', selectedDay);
    const status = next.status ?? statusFilter;
    const source = next.source ?? sourceFilter;
    const attention = next.attention ?? attentionFilter;
    if (status !== 'all') params.set('status', status);
    if (source !== 'all') params.set('source', source);
    if (attention !== 'all') params.set('attention', attention);
    const searchString = params.toString();
    window.history.replaceState(null, '', `${pathname}${searchString ? `?${searchString}` : ''}`);
  };

  const clearFilters = () => {
    setSearch('');
    setStatusFilter('all');
    setSourceFilter('all');
    setAttentionFilter('all');
    syncUrl({ status: 'all', source: 'all', attention: 'all' });
  };

  const selectClass =
    'h-9 rounded-md border border-input bg-background px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50';

  const activeFilterCount = [statusFilter, sourceFilter, attentionFilter].filter(
    (value) => value !== 'all'
  ).length;

  const selectWidth = isDesktop ? '' : ' w-full';

  const filterControls = (
    <>
      <select
        value={statusFilter}
        onChange={(event) => {
          const value = event.target.value as StatusFilter;
          setStatusFilter(value);
          syncUrl({ status: value });
        }}
        aria-label={t('statusFilter')}
        className={`${selectClass}${selectWidth}`}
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
      </select>
      <select
        value={sourceFilter}
        onChange={(event) => {
          const value = event.target.value as SourceFilter;
          setSourceFilter(value);
          syncUrl({ source: value });
        }}
        aria-label={t('sourceFilter')}
        className={`${selectClass}${selectWidth}`}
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
      </select>
      {attentionFilter !== 'all' && (
        <div className={isDesktop ? '' : 'grid w-full'}>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            aria-label={t('removeAttentionFilter')}
            onClick={() => {
              setAttentionFilter('all');
              syncUrl({ attention: 'all' });
            }}
          >
            {t(`attention.${attentionFilter}`)}
            <X
              className="ml-1 h-3.5 w-3.5"
              aria-hidden="true"
            />
          </Button>
        </div>
      )}
      {hasFilters && (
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

  const isTerminalStatus = (status: OrderStatus) =>
    status === ORDER_STATUS.COMPLETED || status === ORDER_STATUS.CANCELLED;
  const activeOrders = filtered.filter(({ order }) => !isTerminalStatus(order.status));
  const finishedOrders = filtered.filter(({ order }) => isTerminalStatus(order.status));
  const isTerminalFilter =
    statusFilter === ORDER_STATUS.COMPLETED || statusFilter === ORDER_STATUS.CANCELLED;
  const nowMs = new Date(now).getTime();
  const formatAge = (createdAt: Date) => {
    const minutes = Math.max(0, Math.floor((nowMs - new Date(createdAt).getTime()) / 60_000));
    if (minutes < 60) return t('ageMinutes', { minutes });
    const hours = Math.floor(minutes / 60);
    const rest = minutes % 60;
    return rest ? t('ageHoursMinutes', { hours, minutes: rest }) : t('ageHours', { hours });
  };

  const renderCards = (views: typeof filtered, layout: 'grid' | 'list') =>
    layout === 'grid' ? (
      <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,340px),1fr))] gap-4">
        {views.map((view) => (
          <OrderCard
            key={view.order.id}
            view={view}
            drivers={drivers}
            layout="grid"
            onUpdated={handleUpdated}
          />
        ))}
      </div>
    ) : (
      <div className="flex flex-col gap-3">
        {views.map((view) => (
          <OrderCard
            key={view.order.id}
            view={view}
            drivers={drivers}
            layout="list"
            onUpdated={handleUpdated}
          />
        ))}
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

  const finishedSection = finishedOrders.length > 0 && (
    <details
      className="group rounded-xl border bg-card/50"
      open={activeOrders.length === 0 ? true : undefined}
    >
      <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-3 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground [&::-webkit-details-marker]:hidden">
        <ChevronRight
          className="size-4 transition-transform group-open:rotate-90"
          aria-hidden="true"
        />
        {t('finishedToday', { count: finishedOrders.length })}
      </summary>
      <div className="border-t p-3">
        {renderCards(finishedOrders, isDesktop ? viewMode : 'list')}
      </div>
    </details>
  );

  return (
    <div className="flex h-full flex-1 flex-col">
      <div className="mb-4 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-3 sm:mb-5 sm:flex sm:flex-wrap sm:items-end sm:justify-between sm:gap-4">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold tracking-tight">{t('title')}</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {t('subtitle', { count: filtered.length })}
          </p>
        </div>
        <div className="contents sm:flex sm:flex-wrap sm:items-center sm:gap-2">
          <Button
            asChild
            className="col-start-2 row-start-1 justify-self-end sm:order-2"
          >
            <Link href="/dashboard/orders/new">
              <Plus className="mr-1.5 h-4 w-4" />
              {t('newOrder')}
            </Link>
          </Button>
          <div className="col-span-2 row-start-2 sm:order-1">
            <OrdersDayNav
              selectedDay={selectedDay}
              todayKey={todayKey}
              isAdmin={isAdmin}
              filterQuery={filterQuery}
            />
          </div>
        </div>
      </div>

      <div className="mb-5 flex flex-wrap items-center gap-2 rounded-xl border bg-card p-2">
        <div className="relative min-w-0 flex-1">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={t('searchPlaceholder')}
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
      ) : isTerminalFilter ? (
        renderCards(filtered, isDesktop ? viewMode : 'list')
      ) : (
        <div className="space-y-4">
          {activeOrders.length === 0 ? (
            noActiveBlock
          ) : viewMode === 'list' || !isDesktop ? (
            renderCards(activeOrders, 'list')
          ) : (
            <div className="grid gap-4 lg:grid-cols-3">
              {(['pending', 'preparing', 'ready'] as const).map((status) => {
                const laneOrders = activeOrders.filter(({ order }) => order.status === status);
                return (
                  <section
                    key={status}
                    aria-label={tStatus(status)}
                    className="space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2 rounded-lg border bg-card/60 px-3 py-2">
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
                    ) : (
                      <div className="space-y-3">
                        {laneOrders.map((view) => (
                          <OrderCard
                            key={view.order.id}
                            view={view}
                            drivers={drivers}
                            layout="grid"
                            onUpdated={handleUpdated}
                          />
                        ))}
                      </div>
                    )}
                  </section>
                );
              })}
            </div>
          )}
          {finishedSection}
        </div>
      )}

      <Sheet
        open={filtersOpen}
        onOpenChange={setFiltersOpen}
      >
        <SheetContent
          side="bottom"
          className="max-h-[85dvh] space-y-4 overflow-y-auto"
        >
          <SheetHeader className="text-left">
            <SheetTitle>{t('filters')}</SheetTitle>
          </SheetHeader>
          <div className="space-y-3">{filterControls}</div>
        </SheetContent>
      </Sheet>
    </div>
  );
}
