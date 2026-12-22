import type { DashboardOrderView, OrderStatus } from '@/modules/orders/types';

import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  buildOrdersBoardDayHref,
  useOrdersBoardState,
  type OrdersBoardStateOptions,
} from '@/modules/dashboard/orders-board-state';

function makeView(
  id: string,
  status: OrderStatus = 'pending',
  overrides: Partial<DashboardOrderView['order']> = {}
): DashboardOrderView {
  const createdAt = new Date('2026-12-20T10:00:00Z');
  return {
    order: {
      id,
      customerId: 'c1',
      takenById: 'u1',
      deliveredById: null,
      subtotal: '21.97',
      deliveryFee: '0.00',
      total: '21.97',
      status,
      orderType: 'pickup',
      source: 'phone',
      paymentMethod: 'cash',
      paymentStatus: 'paid',
      contactName: 'Jane Smith',
      contactPhone: '5491133333333',
      deliveryAddress: '',
      deliveryDirections: '',
      deliveryNotes: '',
      notes: '',
      createdAt,
      updatedAt: createdAt,
      takenBy: { id: 'u1', name: 'Bob Brown' },
      deliveredBy: null,
      statusHistory: [],
      paymentHistory: [],
      ...overrides,
    },
    items: [{ id: 1, name: 'Classic Burger', quantity: 2, subtotal: '17.98' }],
  } as unknown as DashboardOrderView;
}

const storage = vi.hoisted(() => {
  const values = new Map<string, string>();
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => {
      values.set(key, value);
    },
    removeItem: (key: string) => {
      values.delete(key);
    },
    clear: () => values.clear(),
  };
});

function makeOptions(overrides: Partial<OrdersBoardStateOptions> = {}): OrdersBoardStateOptions {
  return {
    orders: [],
    selectedDay: '2026-12-20',
    todayKey: '2026-12-20',
    now: '2026-12-20T12:00:00.000Z',
    pathname: '/dashboard/orders',
    t: (key, values) => (values ? `orders.${key}:${JSON.stringify(values)}` : `orders.${key}`),
    tStatus: (key) => `status.${key}`,
    tSource: (key) => `source.${key}`,
    tPaymentStatus: (key) => `payment.${key}`,
    notify: vi.fn(),
    ...overrides,
  };
}

describe('buildOrdersBoardDayHref', () => {
  it('canonicalizes today and preserves the active filter query', () => {
    expect(buildOrdersBoardDayHref('2026-12-20', '2026-12-20')).toBe('/dashboard/orders');
    expect(
      buildOrdersBoardDayHref('2026-12-19', '2026-12-20', {
        status: 'preparing',
        source: 'all',
        attention: 'missing_fee',
      })
    ).toBe('/dashboard/orders?date=2026-12-19&status=preparing&attention=missing_fee');
    expect(
      buildOrdersBoardDayHref('2026-12-20', '2026-12-20', {
        status: 'all',
        source: 'phone',
        attention: 'all',
      })
    ).toBe('/dashboard/orders?source=phone');
  });
});

describe('useOrdersBoardState', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    storage.clear();
    window.history.replaceState(null, '', '/dashboard/orders');
    Object.defineProperty(window, 'localStorage', {
      value: storage,
      configurable: true,
    });
  });

  it('parses URL-backed filters, builds chip metadata, and applies/clears draft filters', () => {
    const notify = vi.fn();
    const { result } = renderHook(() =>
      useOrdersBoardState(
        makeOptions({
          initialStatus: 'preparing',
          initialSource: 'bogus',
          initialAttention: 'missing_fee',
          notify,
        })
      )
    );

    expect(result.current.activeFilters).toEqual({
      status: 'preparing',
      source: 'all',
      attention: 'missing_fee',
    });
    expect(result.current.activeFilterCount).toBe(2);
    expect(result.current.hasFilters).toBe(true);
    expect(result.current.activeChips).toEqual([
      { key: 'status', label: 'status.preparing', resetPatch: { status: 'all' } },
      {
        key: 'attention',
        label: 'orders.attention.missing_fee',
        resetPatch: { attention: 'all' },
      },
    ]);

    act(() => result.current.updateDraftFilters({ status: 'ready' }));
    expect(result.current.draftFilters.status).toBe('ready');
    expect(result.current.activeFilters.status).toBe('preparing');
    expect(result.current.filtersDirty).toBe(true);

    act(() => result.current.applyDraftFilters());
    expect(result.current.activeFilters.status).toBe('ready');
    expect(result.current.filtersDirty).toBe(false);
    expect(window.location.search).toBe('?status=ready&attention=missing_fee');

    act(() => result.current.setSearch('Alice'));
    act(() => result.current.clearFilters());
    expect(result.current.draftFilters).toEqual({
      status: 'all',
      source: 'all',
      attention: 'all',
    });
    expect(result.current.activeFilters).toEqual({
      status: 'all',
      source: 'all',
      attention: 'all',
    });
    expect(result.current.search).toBe('');
    expect(result.current.filtersOpen).toBe(false);
    expect(window.location.search).toBe('');
  });

  it('sorts active orders oldest first, finished newest first, and formats lanes and ages', () => {
    const pendingOlder = makeView('pending-older', 'pending', {
      createdAt: new Date('2026-12-20T10:30:00Z'),
    });
    const pendingNewer = makeView('pending-newer', 'pending', {
      createdAt: new Date('2026-12-20T11:30:00Z'),
    });
    const preparing = makeView('preparing-1', 'preparing', {
      createdAt: new Date('2026-12-20T11:00:00Z'),
    });
    const ready = makeView('ready-1', 'ready', {
      createdAt: new Date('2026-12-20T09:00:00Z'),
    });
    const completed = makeView('completed-1', 'completed', {
      createdAt: new Date('2026-12-20T08:00:00Z'),
    });
    const cancelled = makeView('cancelled-1', 'cancelled', {
      createdAt: new Date('2026-12-20T09:30:00Z'),
    });

    const { result } = renderHook(() =>
      useOrdersBoardState(
        makeOptions({
          orders: [completed, pendingNewer, ready, pendingOlder, cancelled, preparing],
        })
      )
    );

    expect(result.current.filteredOrders.map((view) => view.order.id)).toEqual([
      'ready-1',
      'pending-older',
      'preparing-1',
      'pending-newer',
      'cancelled-1',
      'completed-1',
    ]);
    expect(result.current.lanes.map((lane) => lane.status)).toEqual([
      'pending',
      'preparing',
      'ready',
    ]);
    expect(result.current.lanes.map((lane) => lane.orders.map((view) => view.order.id))).toEqual([
      ['pending-older', 'pending-newer'],
      ['preparing-1'],
      ['ready-1'],
    ]);
    expect(result.current.lanes[0].oldestAge).toBe(
      'orders.ageHoursMinutes:{"hours":1,"minutes":30}'
    );
    expect(result.current.lanes[1].oldestAge).toBe('orders.ageHours:{"hours":1}');
    expect(result.current.lanes[2].oldestAge).toBe('orders.ageHours:{"hours":3}');
    expect(result.current.completedCount).toBe(1);
    expect(result.current.cancelledCount).toBe(1);
    expect(result.current.oldestFinishedAge).toBe('orders.ageHours:{"hours":4}');
    expect(result.current.formatAge(new Date('2026-12-20T11:45:00Z'))).toBe(
      'orders.ageMinutes:{"minutes":15}'
    );
    expect(result.current.formatAge(new Date('2026-12-20T13:00:00Z'))).toBe(
      'orders.ageMinutes:{"minutes":0}'
    );
    expect(result.current.isAgeStale(ready.order.createdAt)).toBe(true);
    expect(result.current.isAgeStale(pendingOlder.order.createdAt)).toBe(false);
    expect(result.current.isAgeStale(new Date('2026-12-20T09:59:00Z'))).toBe(true);
  });

  it('filters by normalized phone, name, id, notes, source, and attention', () => {
    const pickup = makeView('pickup-1', 'pending', {
      contactName: 'Jane Smith',
      contactPhone: '5491133333333',
      notes: 'No onions',
    });
    const delivery = makeView('delivery-1', 'preparing', {
      contactName: 'Alice Delivery',
      contactPhone: '',
      notes: 'Ring bell',
      orderType: 'delivery',
      deliveryFee: null,
      source: 'walk_in',
    });

    const { result } = renderHook(() =>
      useOrdersBoardState(
        makeOptions({
          orders: [pickup, delivery],
          initialSource: 'walk_in',
          initialAttention: 'missing_fee',
        })
      )
    );
    expect(result.current.filteredOrders.map((view) => view.order.id)).toEqual(['delivery-1']);

    act(() => result.current.clearFilters());
    expect(result.current.filteredOrders).toHaveLength(2);

    act(() => result.current.setSearch('+54 9 11 3333-3333'));
    expect(result.current.filteredOrders.map((view) => view.order.id)).toEqual(['pickup-1']);

    act(() => result.current.setSearch('ring'));
    expect(result.current.filteredOrders.map((view) => view.order.id)).toEqual(['delivery-1']);

    act(() => result.current.setSearch('PICKUP-1'));
    expect(result.current.filteredOrders.map((view) => view.order.id)).toEqual(['pickup-1']);

    act(() =>
      result.current.updateDraftFilters({
        attention: 'unassigned_driver',
      })
    );
    act(() => result.current.applyDraftFilters());
    act(() => result.current.setSearch(''));
    expect(result.current.filteredOrders.map((view) => view.order.id)).toEqual(['delivery-1']);
  });

  it('preserves search across day changes while closing details on the new day', () => {
    const first = makeView('order-1', 'pending', { contactName: 'Jane Smith' });
    const second = makeView('order-2', 'pending', { contactName: 'Alice Delivery' });
    const props = {
      ...makeOptions({ orders: [first, second], initialOrderId: 'order-1' }),
    };
    const { result, rerender } = renderHook(
      (options: OrdersBoardStateOptions) => useOrdersBoardState(options),
      { initialProps: props }
    );

    expect(result.current.detailsOrderId).toBe('order-1');
    act(() => result.current.setSearch('Alice'));
    expect(result.current.filteredOrders.map((view) => view.order.id)).toEqual(['order-2']);
    expect(result.current.detailsOrderId).toBeNull();

    act(() => result.current.handleDetailsOpenChange('order-2', true));
    expect(result.current.detailsOrderId).toBe('order-2');

    rerender({ ...props, selectedDay: '2026-12-19' });
    expect(result.current.search).toBe('Alice');
    expect(result.current.filteredOrders.map((view) => view.order.id)).toEqual(['order-2']);
    expect(result.current.detailsOrderId).toBeNull();
  });

  it('prunes a hidden order detail selection and keeps it closed when the order reappears', () => {
    const first = makeView('order-1', 'pending', { contactName: 'Jane Smith' });
    const second = makeView('order-2', 'pending', { contactName: 'Alice Delivery' });
    const { result } = renderHook(() =>
      useOrdersBoardState(makeOptions({ orders: [first, second] }))
    );

    act(() => result.current.handleDetailsOpenChange('order-2', true));
    expect(result.current.detailsOrderId).toBe('order-2');

    act(() => result.current.setSearch('Jane'));
    expect(result.current.detailsOrderId).toBeNull();

    act(() => result.current.setSearch(''));
    expect(result.current.detailsOrderId).toBeNull();
  });

  it('syncs order deep links while preserving history state and scrubs stale order params', async () => {
    const routerState = { marker: 'router' };
    window.history.replaceState(routerState, '', '/dashboard/orders');
    const replaceStateSpy = vi.spyOn(window.history, 'replaceState');
    const first = makeView('order-1');
    const { result, unmount } = renderHook(() =>
      useOrdersBoardState(
        makeOptions({
          orders: [first],
          selectedDay: '2026-12-19',
          todayKey: '2026-12-20',
          initialStatus: 'pending',
        })
      )
    );

    act(() => result.current.handleDetailsOpenChange('order-1', true));
    expect(replaceStateSpy).toHaveBeenLastCalledWith(
      routerState,
      '',
      '/dashboard/orders?date=2026-12-19&status=pending&order=order-1'
    );
    act(() => result.current.handleDetailsOpenChange('order-1', false));
    expect(replaceStateSpy).toHaveBeenLastCalledWith(
      routerState,
      '',
      '/dashboard/orders?date=2026-12-19&status=pending'
    );
    unmount();
    replaceStateSpy.mockRestore();

    window.history.replaceState(null, '', '/dashboard/orders?order=missing-order');
    const scrubSpy = vi.spyOn(window.history, 'replaceState').mockImplementation(() => undefined);
    const missing = renderHook(() =>
      useOrdersBoardState(
        makeOptions({
          orders: [first],
          initialOrderId: 'missing-order',
        })
      )
    );
    await waitFor(() => expect(scrubSpy).toHaveBeenCalledWith(null, '', '/dashboard/orders'));
    expect(missing.result.current.detailsOrderId).toBeNull();
    missing.unmount();
    scrubSpy.mockRestore();
  });

  it('applies optimistic overrides per order and drops them when fresh orders arrive', () => {
    const notify = vi.fn();
    const orders = [makeView('order-1', 'pending')];
    const { result, rerender } = renderHook(
      (nextOrders: DashboardOrderView[]) =>
        useOrdersBoardState(makeOptions({ orders: nextOrders, notify })),
      { initialProps: orders }
    );

    act(() =>
      result.current.handleUpdated('order-1', {
        status: 'preparing',
        paymentStatus: 'unpaid',
      })
    );
    expect(result.current.filteredOrders[0].order.status).toBe('preparing');
    expect(result.current.filteredOrders[0].order.paymentStatus).toBe('unpaid');
    expect(notify).toHaveBeenCalledWith({
      description: 'orders.statusUpdated:{"name":"Jane Smith","status":"status.preparing"}',
    });
    expect(notify).toHaveBeenCalledWith({
      description: 'orders.paymentUpdated:{"name":"Jane Smith","status":"payment.unpaid"}',
    });

    act(() => result.current.handleUpdated('order-1', { deliveryFee: '3.00' }));
    expect(result.current.filteredOrders[0].order.deliveryFee).toBe('3.00');

    rerender(orders);
    expect(result.current.filteredOrders[0].order.status).toBe('preparing');

    rerender([...orders]);
    expect(result.current.filteredOrders[0].order.status).toBe('pending');
    expect(result.current.filteredOrders[0].order.deliveryFee).toBe('0.00');
  });

  it('syncs initial filter props into draft and active filters without clearing search', () => {
    const { result, rerender } = renderHook(
      (options: OrdersBoardStateOptions) => useOrdersBoardState(options),
      { initialProps: makeOptions() }
    );

    act(() => result.current.setSearch('Alice'));
    rerender(makeOptions({ initialStatus: 'ready', initialSource: 'walk_in' }));
    expect(result.current.draftFilters).toEqual({
      status: 'ready',
      source: 'walk_in',
      attention: 'all',
    });
    expect(result.current.activeFilters).toEqual({
      status: 'ready',
      source: 'walk_in',
      attention: 'all',
    });
    expect(result.current.search).toBe('Alice');
  });

  it('resets URL filter props on each transition including a return to the prior query', () => {
    const { result, rerender } = renderHook(
      (options: OrdersBoardStateOptions) => useOrdersBoardState(options),
      { initialProps: makeOptions({ initialStatus: 'pending' }) }
    );

    act(() => result.current.updateDraftFilters({ status: 'ready' }));
    act(() => result.current.applyDraftFilters());
    expect(result.current.activeFilters.status).toBe('ready');

    rerender(makeOptions({ initialStatus: 'preparing' }));
    expect(result.current.activeFilters.status).toBe('preparing');

    rerender(makeOptions({ initialStatus: 'pending' }));
    expect(result.current.activeFilters.status).toBe('pending');
    expect(result.current.draftFilters.status).toBe('pending');
  });

  it('persists the grid/list view preference', () => {
    const { result } = renderHook(() => useOrdersBoardState(makeOptions()));
    expect(result.current.viewMode).toBe('grid');
    act(() => result.current.setViewMode('list'));
    expect(result.current.viewMode).toBe('list');
    expect(window.localStorage.getItem('fastfood.orders.view')).toBe('list');
  });
});
