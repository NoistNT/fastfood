'use client';

import type {
  DashboardOrderView,
  OrderDetailsPatch,
  OrderSource,
  OrderStatus,
} from '@/modules/orders/types';

import { useCallback, useEffect, useMemo, useState } from 'react';

import { normalizePhoneNumber } from '@/lib/phone';
import { usePersistedValue } from '@/modules/core/hooks/use-persisted-value';
import { isTerminalStatus } from '@/modules/orders/helpers';
import { ACTIVE_ORDER_STATUSES, getOrderAttention } from '@/modules/orders/requirements';
import { ORDER_SOURCE, ORDER_STATUS } from '@/modules/orders/types';

export type OrdersBoardStatusFilter = 'all' | OrderStatus;
export type OrdersBoardSourceFilter = 'all' | OrderSource;
export type OrdersBoardAttentionFilter = 'all' | 'missing_fee' | 'unassigned_driver';
export type OrdersBoardViewMode = 'grid' | 'list';

export interface OrdersBoardFilters {
  status: OrdersBoardStatusFilter;
  source: OrdersBoardSourceFilter;
  attention: OrdersBoardAttentionFilter;
}

export interface OrdersBoardFilterChip {
  key: 'status' | 'source' | 'attention';
  label: string;
  resetPatch: Partial<OrdersBoardFilters>;
}

export interface OrdersBoardLane {
  status: OrderStatus;
  orders: DashboardOrderView[];
  oldestAge: string | null;
}

export type OrdersBoardTranslate = (
  key: string,
  values?: Record<string, string | number>
) => string;

export interface OrdersBoardNotifyInput {
  description: string;
}

export interface OrdersBoardStateOptions {
  orders: DashboardOrderView[];
  selectedDay: string;
  todayKey: string;
  initialStatus?: string;
  initialSource?: string;
  initialAttention?: string;
  initialOrderId?: string;
  now: string;
  pathname: string;
  t: OrdersBoardTranslate;
  tStatus: OrdersBoardTranslate;
  tSource: OrdersBoardTranslate;
  tPaymentStatus: OrdersBoardTranslate;
  notify: (input: OrdersBoardNotifyInput) => void;
}

export interface OrdersBoardState {
  draftFilters: OrdersBoardFilters;
  activeFilters: OrdersBoardFilters;
  activeChips: OrdersBoardFilterChip[];
  activeFilterCount: number;
  hasFilters: boolean;
  filtersDirty: boolean;
  search: string;
  filtersOpen: boolean;
  viewMode: OrdersBoardViewMode;
  detailsOrderId: string | null;
  filteredOrders: DashboardOrderView[];
  activeOrders: DashboardOrderView[];
  finishedOrders: DashboardOrderView[];
  lanes: OrdersBoardLane[];
  isTerminalFilter: boolean;
  completedCount: number;
  cancelledCount: number;
  oldestFinishedAge: string | null;
  formatAge: (createdAt: Date) => string;
  updateDraftFilters: (patch: Partial<OrdersBoardFilters>) => void;
  updateSearch: (value: string) => void;
  setFiltersOpen: (open: boolean) => void;
  setViewMode: (mode: OrdersBoardViewMode) => void;
  applyDraftFilters: () => void;
  clearFilters: () => void;
  applyFilterPatch: (patch: Partial<OrdersBoardFilters>) => void;
  handleDetailsOpenChange: (id: string, open: boolean) => void;
  handleUpdated: (id: string, patch: OrderDetailsPatch) => void;
}

const ORDERS_VIEW_KEY = 'fastfood.orders.view';
const CLEARED_FILTERS: OrdersBoardFilters = {
  status: 'all',
  source: 'all',
  attention: 'all',
};

function isViewMode(value: string): value is OrdersBoardViewMode {
  return value === 'grid' || value === 'list';
}

function parseStatusFilter(value?: string): OrdersBoardStatusFilter {
  return value && (Object.values(ORDER_STATUS) as string[]).includes(value)
    ? (value as OrdersBoardStatusFilter)
    : 'all';
}

function parseSourceFilter(value?: string): OrdersBoardSourceFilter {
  return value && (Object.values(ORDER_SOURCE) as string[]).includes(value)
    ? (value as OrdersBoardSourceFilter)
    : 'all';
}

function parseAttentionFilter(value?: string): OrdersBoardAttentionFilter {
  return value === 'missing_fee' || value === 'unassigned_driver' ? value : 'all';
}

function sameFilters(a: OrdersBoardFilters, b: OrdersBoardFilters) {
  return a.status === b.status && a.source === b.source && a.attention === b.attention;
}

function buildBoardFilterParams(filters: OrdersBoardFilters) {
  const params = new URLSearchParams();
  if (filters.status !== 'all') params.set('status', filters.status);
  if (filters.source !== 'all') params.set('source', filters.source);
  if (filters.attention !== 'all') params.set('attention', filters.attention);
  return params;
}

function buildOrdersBoardUrl(
  pathname: string,
  selectedDay: string,
  todayKey: string,
  filters: OrdersBoardFilters,
  orderId: string | null
) {
  const params = new URLSearchParams();
  if (selectedDay !== todayKey) params.set('date', selectedDay);
  buildBoardFilterParams(filters).forEach((value, key) => params.set(key, value));
  if (orderId) params.set('order', orderId);
  const query = params.toString();
  return `${pathname}${query ? `?${query}` : ''}`;
}

/**
 * Day navigation keeps the same active board filters while canonicalizing
 * today's route back to the bare orders path.
 */
export function buildOrdersBoardDayHref(
  dayKey: string,
  todayKey: string,
  filters: OrdersBoardFilters = CLEARED_FILTERS
) {
  return buildOrdersBoardUrl('/dashboard/orders', dayKey, todayKey, filters, null);
}

export function useOrdersBoardState({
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
  notify,
}: OrdersBoardStateOptions): OrdersBoardState {
  const [overridesState, setOverridesState] = useState<{
    source: DashboardOrderView[];
    map: Record<string, OrderDetailsPatch>;
  }>({ source: orders, map: {} });
  const overrides = useMemo(
    () => (overridesState.source === orders ? overridesState.map : {}),
    [orders, overridesState]
  );

  const filtersPropKey = `${initialStatus ?? ''}|${initialSource ?? ''}|${initialAttention ?? ''}`;
  const initialFilters = useMemo<OrdersBoardFilters>(
    () => ({
      status: parseStatusFilter(initialStatus),
      source: parseSourceFilter(initialSource),
      attention: parseAttentionFilter(initialAttention),
    }),
    [initialStatus, initialSource, initialAttention]
  );
  const [filtersState, setFiltersState] = useState<{
    key: string;
    draft: OrdersBoardFilters;
    active: OrdersBoardFilters;
  }>(() => ({ key: filtersPropKey, draft: initialFilters, active: initialFilters }));
  const effectiveFilters =
    filtersState.key === filtersPropKey
      ? filtersState
      : { key: filtersPropKey, draft: initialFilters, active: initialFilters };
  const draftFilters = effectiveFilters.draft;
  const activeFilters = effectiveFilters.active;

  const [search, setSearch] = useState('');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [viewMode, setViewMode] = usePersistedValue<OrdersBoardViewMode>(
    ORDERS_VIEW_KEY,
    'grid',
    isViewMode
  );
  const [detailsState, setDetailsState] = useState(() => ({
    selectedDay,
    initialOrderId,
    detailsOrderId:
      initialOrderId && orders.some((view) => view.order.id === initialOrderId)
        ? initialOrderId
        : null,
  }));
  let detailsOrderId = detailsState.detailsOrderId;
  if (detailsState.selectedDay !== selectedDay) {
    detailsOrderId = null;
  } else if (detailsState.initialOrderId !== initialOrderId) {
    if (initialOrderId && orders.some((view) => view.order.id === initialOrderId)) {
      detailsOrderId = initialOrderId;
    }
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
        notify({
          description: t('statusUpdated', {
            name,
            status: tStatus(patch.status),
          }),
        });
      }
      if (patch.paymentStatus) {
        notify({
          description: t('paymentUpdated', {
            name,
            status: tPaymentStatus(patch.paymentStatus),
          }),
        });
      }
    },
    [notify, orders, t, tPaymentStatus, tStatus]
  );

  const normalizedOrders = useMemo(
    () =>
      orders.map((view) => {
        const patch = overrides[view.order.id];
        return patch ? { ...view, order: { ...view.order, ...patch } } : view;
      }),
    [orders, overrides]
  );

  const filteredOrders = useMemo(() => {
    const query = search.trim().toLowerCase();
    const phoneQuery = normalizePhoneNumber(search);
    return normalizedOrders
      .filter(({ order }) => {
        if (activeFilters.status !== 'all' && order.status !== activeFilters.status) {
          return false;
        }
        if (activeFilters.source !== 'all' && order.source !== activeFilters.source) {
          return false;
        }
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
  }, [activeFilters, normalizedOrders, search]);

  if (detailsOrderId && !filteredOrders.some((view) => view.order.id === detailsOrderId)) {
    detailsOrderId = null;
  }
  if (
    detailsState.selectedDay !== selectedDay ||
    detailsState.initialOrderId !== initialOrderId ||
    detailsState.detailsOrderId !== detailsOrderId
  ) {
    setDetailsState({ selectedDay, initialOrderId, detailsOrderId });
  }

  const hasFilters =
    search.trim() !== '' ||
    activeFilters.status !== 'all' ||
    activeFilters.source !== 'all' ||
    activeFilters.attention !== 'all';

  const filtersDirty = !sameFilters(draftFilters, activeFilters);

  const syncUrl = useCallback(
    (filters: OrdersBoardFilters, orderId: string | null) => {
      if (typeof window === 'undefined') return;
      window.history.replaceState(
        window.history.state,
        '',
        buildOrdersBoardUrl(pathname, selectedDay, todayKey, filters, orderId)
      );
    },
    [pathname, selectedDay, todayKey]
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

  const updateDraftFilters = useCallback(
    (patch: Partial<OrdersBoardFilters>) => {
      setFiltersState((previous) => {
        const current =
          previous.key === filtersPropKey
            ? previous
            : { key: filtersPropKey, draft: initialFilters, active: initialFilters };
        return { ...current, draft: { ...current.draft, ...patch } };
      });
    },
    [filtersPropKey, initialFilters]
  );

  const updateSearch = useCallback((value: string) => {
    setSearch(value);
  }, []);

  const applyDraftFilters = useCallback(() => {
    if (!filtersDirty) return;
    setFiltersState({ key: filtersPropKey, draft: draftFilters, active: draftFilters });
    syncUrl(draftFilters, detailsOrderId);
    setFiltersOpen(false);
  }, [detailsOrderId, draftFilters, filtersDirty, filtersPropKey, syncUrl]);

  const clearFilters = useCallback(() => {
    setFiltersState({ key: filtersPropKey, draft: CLEARED_FILTERS, active: CLEARED_FILTERS });
    setSearch('');
    syncUrl(CLEARED_FILTERS, detailsOrderId);
    setFiltersOpen(false);
  }, [detailsOrderId, filtersPropKey, syncUrl]);

  const applyFilterPatch = useCallback(
    (patch: Partial<OrdersBoardFilters>) => {
      const next = { ...activeFilters, ...patch };
      setFiltersState({ key: filtersPropKey, draft: next, active: next });
      syncUrl(next, detailsOrderId);
    },
    [activeFilters, detailsOrderId, filtersPropKey, syncUrl]
  );

  const activeFilterCount = [
    activeFilters.status,
    activeFilters.source,
    activeFilters.attention,
  ].filter((value) => value !== 'all').length;

  const activeChips = useMemo<OrdersBoardFilterChip[]>(() => {
    const chips: OrdersBoardFilterChip[] = [];
    if (activeFilters.status !== 'all') {
      chips.push({
        key: 'status',
        label: tStatus(activeFilters.status),
        resetPatch: { status: 'all' },
      });
    }
    if (activeFilters.source !== 'all') {
      chips.push({
        key: 'source',
        label: tSource(activeFilters.source),
        resetPatch: { source: 'all' },
      });
    }
    if (activeFilters.attention !== 'all') {
      chips.push({
        key: 'attention',
        label: t(`attention.${activeFilters.attention}`),
        resetPatch: { attention: 'all' },
      });
    }
    return chips;
  }, [activeFilters, t, tSource, tStatus]);

  const activeOrders = useMemo(
    () => filteredOrders.filter(({ order }) => !isTerminalStatus(order.status)),
    [filteredOrders]
  );
  const finishedOrders = useMemo(
    () => filteredOrders.filter(({ order }) => isTerminalStatus(order.status)),
    [filteredOrders]
  );
  const isTerminalFilter = activeFilters.status !== 'all' && isTerminalStatus(activeFilters.status);
  const nowMs = new Date(now).getTime();
  const formatAge = useCallback(
    (createdAt: Date) => {
      const minutes = Math.max(0, Math.floor((nowMs - new Date(createdAt).getTime()) / 60_000));
      if (minutes < 60) return t('ageMinutes', { minutes });
      const hours = Math.floor(minutes / 60);
      const rest = minutes % 60;
      return rest ? t('ageHoursMinutes', { hours, minutes: rest }) : t('ageHours', { hours });
    },
    [nowMs, t]
  );

  const lanes = useMemo(
    () =>
      ACTIVE_ORDER_STATUSES.map((status) => {
        const laneOrders = activeOrders.filter(({ order }) => order.status === status);
        return {
          status,
          orders: laneOrders,
          oldestAge: laneOrders.length > 0 ? formatAge(laneOrders[0].order.createdAt) : null,
        };
      }),
    [activeOrders, formatAge]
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
  const oldestFinishedAge = oldestFinished ? formatAge(oldestFinished.order.createdAt) : null;

  const handleDetailsOpenChange = useCallback(
    (id: string, open: boolean) => {
      if (open) {
        setDetailsState({ selectedDay, initialOrderId, detailsOrderId: id });
        syncUrl(activeFilters, id);
        return;
      }
      if (detailsOrderId === id) {
        setDetailsState({ selectedDay, initialOrderId, detailsOrderId: null });
        syncUrl(activeFilters, null);
      }
    },
    [activeFilters, detailsOrderId, initialOrderId, selectedDay, syncUrl]
  );

  return {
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
    updateDraftFilters,
    updateSearch,
    setFiltersOpen,
    setViewMode,
    applyDraftFilters,
    clearFilters,
    applyFilterPatch,
    handleDetailsOpenChange,
    handleUpdated,
  };
}
