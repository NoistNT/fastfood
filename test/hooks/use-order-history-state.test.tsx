import type { OrderHistoryResult } from '@/modules/orders/history';
import type { DashboardOrderView } from '@/modules/orders/types';
import type { OrderHistoryStateOptions } from '@/modules/dashboard/order-history-state';

import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  buildOrderHistoryQuery,
  useOrderHistoryState,
} from '@/modules/dashboard/order-history-state';

const t = (key: string, values?: Record<string, string | number>) =>
  `Features.dashboard.orderHistory.${key}${values ? `:${JSON.stringify(values)}` : ''}`;
const tRow = (key: string, values?: Record<string, string | number>) =>
  `Features.dashboard.table.row.${key}${values ? `:${JSON.stringify(values)}` : ''}`;

const initialResult: OrderHistoryResult = {
  orders: [],
  total: 0,
  page: 1,
  pageSize: 20,
  totalPages: 1,
  drivers: [{ id: 'd1', name: 'Dana Driver' }],
  driverTotals: [],
};

function makeOrderView(id: string): DashboardOrderView {
  const timestamp = new Date('2026-01-15T10:00:00.000Z');
  return {
    order: {
      id,
      customerId: 'c1',
      subtotal: '20.00',
      deliveryFee: null,
      total: '20.00',
      status: 'completed',
      orderType: 'pickup',
      source: 'phone',
      paymentMethod: 'cash',
      paymentStatus: 'paid',
      contactName: 'Ana',
      contactPhone: '',
      deliveryAddress: '',
      notes: '',
      createdAt: timestamp,
      updatedAt: timestamp,
      takenById: null,
      deliveredById: null,
      takenBy: null,
      deliveredBy: null,
      statusHistory: [],
      paymentHistory: [],
    },
    items: [],
  };
}

function makeOptions(overrides: Partial<OrderHistoryStateOptions> = {}): OrderHistoryStateOptions {
  return {
    initialResult,
    t,
    tRow,
    ...overrides,
  };
}

interface DeferredResponse {
  ok: boolean;
  json: () => Promise<unknown>;
}

function deferredResponse() {
  let resolve!: (value: DeferredResponse) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<DeferredResponse>((promiseResolve, promiseReject) => {
    resolve = promiseResolve;
    reject = promiseReject;
  });
  return { promise, resolve, reject };
}

function resultResponse(result: OrderHistoryResult): DeferredResponse {
  return {
    ok: true,
    json: async () => ({ data: result }),
  };
}

describe('buildOrderHistoryQuery', () => {
  it('serializes non-PII filters and keeps free-text search out of the URL', () => {
    expect(
      buildOrderHistoryQuery({
        q: 'Alice',
        status: 'completed',
        source: 'phone',
        paymentStatus: 'paid',
        driverId: '550e8400-e29b-41d4-a716-446655440001',
        from: '2026-12-01',
        to: '2026-12-18',
        page: 3,
      })
    ).toBe(
      '?status=completed&source=phone&paymentStatus=paid&driverId=550e8400-e29b-41d4-a716-446655440001&from=2026-12-01&to=2026-12-18&page=3'
    );
    expect(buildOrderHistoryQuery({ q: 'Alice', page: 1 })).toBe('');
  });
});

describe('useOrderHistoryState', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.clearAllMocks();
    window.history.replaceState(null, '', '/');
    global.fetch = vi.fn().mockResolvedValue(resultResponse(initialResult));
  });

  it('derives draft validation, dirty state, active chips, and disabled controls', () => {
    const { result } = renderHook(() =>
      useOrderHistoryState(
        makeOptions({
          initialFilters: {
            q: '',
            status: 'completed',
            driverId: 'd1',
            from: '2026-12-01',
            page: 1,
          },
        })
      )
    );

    expect(result.current.draft).toEqual({
      q: '',
      status: 'completed',
      driverId: 'd1',
      from: '2026-12-01',
      page: 1,
    });
    expect(result.current.invalidDateRange).toBe(false);
    expect(result.current.dirty).toBe(false);
    expect(result.current.hasFilters).toBe(true);
    expect(result.current.activeFilterCount).toBe(3);
    expect(result.current.activeChips).toEqual([
      {
        key: 'status',
        label: 'Features.dashboard.table.row.status.completed',
        clear: { status: undefined },
      },
      { key: 'driverId', label: 'Dana Driver', clear: { driverId: undefined } },
      {
        key: 'from',
        label: 'Features.dashboard.orderHistory.from: 2026-12-01',
        clear: { from: undefined },
      },
    ]);
    expect(result.current.applyDisabled).toBe(true);
    expect(result.current.clearDisabled).toBe(false);

    act(() => result.current.patchDraft({ q: '  Ana  ', from: '2026-12-18', to: '2026-12-01' }));
    expect(result.current.draft.q).toBe('  Ana  ');
    expect(result.current.invalidDateRange).toBe(true);
    expect(result.current.dirty).toBe(true);
    expect(result.current.applyDisabled).toBe(true);

    act(() => result.current.patchDraft({ to: '2026-12-31' }));
    expect(result.current.invalidDateRange).toBe(false);
    expect(result.current.applyDisabled).toBe(false);
  });

  it('starts with clear and apply disabled when no filters are active', () => {
    const { result } = renderHook(() => useOrderHistoryState(makeOptions()));

    expect(result.current.hasFilters).toBe(false);
    expect(result.current.activeFilterCount).toBe(0);
    expect(result.current.activeChips).toEqual([]);
    expect(result.current.invalidDateRange).toBe(false);
    expect(result.current.dirty).toBe(false);
    expect(result.current.applyDisabled).toBe(true);
    expect(result.current.clearDisabled).toBe(true);
  });

  it('falls back to the unknown driver label when the active driver is missing', () => {
    const { result } = renderHook(() =>
      useOrderHistoryState(
        makeOptions({
          initialFilters: { q: '', driverId: 'missing', page: 1 },
        })
      )
    );
    expect(result.current.activeChips).toEqual([
      {
        key: 'driverId',
        label: 'Features.dashboard.orderHistory.unknownDriver',
        clear: { driverId: undefined },
      },
    ]);
  });

  it('applies trimmed draft filters, resets page, closes the mobile sheet, and persists URL state', async () => {
    const userFilters = {
      ...initialResult,
      orders: [makeOrderView('order-1')],
      total: 1,
    };
    const fetchMock = vi.fn().mockResolvedValue(resultResponse(userFilters));
    global.fetch = fetchMock;
    const replaceStateSpy = vi.spyOn(window.history, 'replaceState');

    const { result } = renderHook(() =>
      useOrderHistoryState(
        makeOptions({
          initialFilters: { q: '', page: 3 },
        })
      )
    );

    act(() => {
      result.current.setFiltersOpen(true);
      result.current.patchDraft({ q: '  Alice  ', status: 'completed' });
    });
    expect(result.current.filtersOpen).toBe(true);

    let ok = false;
    await act(async () => {
      ok = await result.current.applyFilters();
    });

    expect(ok).toBe(true);
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/orders/history',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ q: 'Alice', page: 1, status: 'completed' }),
      })
    );
    expect(result.current.result.orders.map((view) => view.order.id)).toEqual(['order-1']);
    expect(result.current.draft).toEqual({ q: 'Alice', status: 'completed', page: 1 });
    expect(result.current.filtersOpen).toBe(false);
    expect(result.current.isLoading).toBe(false);
    expect(result.current.dirty).toBe(false);
    expect(result.current.applyDisabled).toBe(true);
    expect(replaceStateSpy).toHaveBeenLastCalledWith(
      { orderHistorySearch: 'Alice' },
      '',
      '/?status=completed'
    );
  });

  it('blocks apply for an invalid date range and clears filters through one action', async () => {
    const fetchMock = vi.fn().mockResolvedValue(resultResponse(initialResult));
    global.fetch = fetchMock;

    const { result } = renderHook(() =>
      useOrderHistoryState(
        makeOptions({
          initialFilters: { q: '', status: 'completed', page: 1 },
        })
      )
    );

    act(() => result.current.patchDraft({ from: '2026-12-18', to: '2026-12-01' }));
    act(() => result.current.setFiltersOpen(true));
    let ok = true;
    await act(async () => {
      ok = await result.current.applyFilters();
    });
    expect(ok).toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(result.current.filtersOpen).toBe(true);

    await act(async () => {
      ok = await result.current.clearFilters();
    });
    expect(ok).toBe(true);
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/orders/history',
      expect.objectContaining({ body: JSON.stringify({ q: '', page: 1 }) })
    );
    expect(result.current.draft).toEqual({ q: '', page: 1 });
    expect(result.current.filtersOpen).toBe(false);
    expect(result.current.clearDisabled).toBe(true);
    expect(window.location.search).toBe('');
  });

  it('removes an active filter chip by loading the patched active filters at page one', async () => {
    const fetchMock = vi.fn().mockResolvedValue(resultResponse(initialResult));
    global.fetch = fetchMock;

    const { result } = renderHook(() =>
      useOrderHistoryState(
        makeOptions({
          initialFilters: {
            q: '',
            status: 'completed',
            driverId: 'd1',
            from: '2026-12-01',
            page: 2,
          },
        })
      )
    );

    expect(result.current.draft).toEqual({
      q: '',
      status: 'completed',
      driverId: 'd1',
      from: '2026-12-01',
      page: 2,
    });

    let ok = false;
    await act(async () => {
      ok = await result.current.removeActiveFilter({ status: undefined });
    });
    expect(ok).toBe(true);
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/orders/history',
      expect.objectContaining({
        body: JSON.stringify({ q: '', driverId: 'd1', from: '2026-12-01', page: 1 }),
      })
    );
    expect(result.current.draft).toEqual({
      q: '',
      driverId: 'd1',
      from: '2026-12-01',
      page: 1,
    });
  });

  it('paginates through the active filters and updates the URL', async () => {
    const pageTwo = {
      ...initialResult,
      orders: [makeOrderView('order-page-2')],
      page: 2,
      total: 21,
      totalPages: 2,
    };
    const fetchMock = vi.fn().mockResolvedValue(resultResponse(pageTwo));
    global.fetch = fetchMock;
    const replaceStateSpy = vi.spyOn(window.history, 'replaceState');

    const { result } = renderHook(() =>
      useOrderHistoryState(
        makeOptions({
          initialFilters: { q: 'Alice', status: 'completed', page: 1 },
        })
      )
    );

    let ok = false;
    await act(async () => {
      ok = await result.current.changePage(2);
    });
    expect(ok).toBe(true);
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/orders/history',
      expect.objectContaining({
        body: JSON.stringify({ q: 'Alice', status: 'completed', page: 2 }),
      })
    );
    expect(result.current.result.page).toBe(2);
    expect(replaceStateSpy).toHaveBeenLastCalledWith(
      { orderHistorySearch: 'Alice' },
      '',
      '/?status=completed&page=2'
    );
  });

  it('ignores stale responses, suppresses duplicate in-flight submits, and aborts on unmount', async () => {
    const requests: ReturnType<typeof deferredResponse>[] = [];
    const signals: Array<AbortSignal | undefined> = [];
    global.fetch = vi.fn((_url: RequestInfo | URL, init?: RequestInit) => {
      signals.push(init?.signal ?? undefined);
      const request = deferredResponse();
      requests.push(request);
      return request.promise;
    }) as unknown as typeof fetch;

    const { result, unmount } = renderHook(() =>
      useOrderHistoryState(
        makeOptions({
          initialFilters: { q: '', page: 1 },
        })
      )
    );

    let duplicate!: Promise<boolean>;
    act(() => {
      void result.current.changePage(2);
      duplicate = result.current.changePage(2);
    });
    await waitFor(() => expect(global.fetch).toHaveBeenCalledTimes(1));
    expect(await duplicate).toBe(false);
    expect(result.current.isLoading).toBe(true);

    act(() => result.current.patchDraft({ q: 'new' }));
    let secondOk = false;
    act(() => {
      void result.current.applyFilters().then((value) => {
        secondOk = value;
      });
    });
    await waitFor(() => expect(global.fetch).toHaveBeenCalledTimes(2));
    expect(signals[0]?.aborted).toBe(true);
    expect(signals[1]?.aborted).toBe(false);

    await act(async () => {
      requests[1].resolve(
        resultResponse({
          ...initialResult,
          orders: [makeOrderView('newer-order')],
          page: 2,
          totalPages: 2,
          total: 21,
        })
      );
    });
    await waitFor(() => expect(secondOk).toBe(true));
    expect(result.current.result.orders.map((view) => view.order.id)).toEqual(['newer-order']);

    await act(async () => {
      requests[0].resolve(
        resultResponse({
          ...initialResult,
          orders: [makeOrderView('older-order')],
          page: 3,
          totalPages: 3,
          total: 41,
        })
      );
    });
    expect(result.current.result.orders.map((view) => view.order.id)).toEqual(['newer-order']);

    act(() => result.current.patchDraft({ q: 'pending' }));
    act(() => {
      void result.current.applyFilters();
    });
    await waitFor(() => expect(global.fetch).toHaveBeenCalledTimes(3));
    expect(signals[2]?.aborted).toBe(false);
    unmount();
    expect(signals[2]?.aborted).toBe(true);
  });

  it('keeps stale results on failure and retries the failed filters', async () => {
    const fetchMock = vi
      .fn()
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValueOnce(
        resultResponse({
          ...initialResult,
          orders: [makeOrderView('order-1')],
          total: 1,
        })
      );
    global.fetch = fetchMock;

    const { result } = renderHook(() =>
      useOrderHistoryState(
        makeOptions({
          initialFilters: { q: '', page: 1 },
        })
      )
    );

    act(() => {
      result.current.setFiltersOpen(true);
      result.current.patchDraft({ q: '  missing  ' });
    });
    let ok = true;
    await act(async () => {
      ok = await result.current.applyFilters();
    });
    expect(ok).toBe(false);
    expect(result.current.error).toBe('Features.dashboard.orderHistory.loadFailed');
    expect(result.current.isLoading).toBe(false);
    expect(result.current.filtersOpen).toBe(true);
    expect(result.current.draft.q).toBe('  missing  ');
    expect(result.current.result.orders).toEqual([]);

    act(() => result.current.patchDraft({ q: 'changed-after-failure' }));
    await act(async () => {
      ok = await result.current.retryFailedLoad();
    });
    expect(ok).toBe(true);
    expect(fetchMock).toHaveBeenLastCalledWith(
      '/api/orders/history',
      expect.objectContaining({ body: JSON.stringify({ q: 'missing', page: 1 }) })
    );
    expect(result.current.error).toBeNull();
    expect(result.current.filtersOpen).toBe(false);
    expect(result.current.draft).toEqual({ q: 'missing', page: 1 });
    expect(result.current.result.orders.map((view) => view.order.id)).toEqual(['order-1']);
  });

  it('refreshes the active filters and keeps successful loads synchronized with draft state', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      resultResponse({
        ...initialResult,
        orders: [makeOrderView('order-1')],
        total: 1,
      })
    );
    global.fetch = fetchMock;

    const { result } = renderHook(() =>
      useOrderHistoryState(
        makeOptions({
          initialFilters: { q: '', status: 'completed', page: 1 },
        })
      )
    );

    act(() => result.current.patchDraft({ status: 'cancelled' }));
    let ok = false;
    await act(async () => {
      ok = await result.current.refresh();
    });
    expect(ok).toBe(true);
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/orders/history',
      expect.objectContaining({
        body: JSON.stringify({ q: '', status: 'completed', page: 1 }),
      })
    );
    expect(result.current.result.orders.map((view) => view.order.id)).toEqual(['order-1']);
    expect(result.current.draft).toEqual({ q: '', status: 'completed', page: 1 });
  });

  it('keeps unrelated history state while clearing the stored search when filters clear', async () => {
    window.history.replaceState(
      { routerKey: 'keep' },
      '',
      '/dashboard/orders/history?status=completed'
    );
    const fetchMock = vi.fn().mockResolvedValue(resultResponse(initialResult));
    global.fetch = fetchMock;

    const { result } = renderHook(() =>
      useOrderHistoryState(
        makeOptions({
          initialFilters: { q: '', status: 'completed', page: 1 },
        })
      )
    );

    act(() => result.current.patchDraft({ q: 'Alice' }));
    await act(async () => {
      await result.current.applyFilters();
    });
    expect(window.history.state).toEqual({
      routerKey: 'keep',
      orderHistorySearch: 'Alice',
    });
    expect(window.location.pathname).toBe('/dashboard/orders/history');
    expect(window.location.search).toBe('?status=completed');

    await act(async () => {
      await result.current.clearFilters();
    });
    expect(window.history.state).toEqual({ routerKey: 'keep' });
    expect(window.location.pathname).toBe('/dashboard/orders/history');
    expect(window.location.search).toBe('');
  });

  it('ignores a stale failure after a newer request succeeds', async () => {
    const requests: ReturnType<typeof deferredResponse>[] = [];
    global.fetch = vi.fn(() => {
      const request = deferredResponse();
      requests.push(request);
      return request.promise;
    }) as unknown as typeof fetch;

    const { result } = renderHook(() => useOrderHistoryState(makeOptions()));

    act(() => result.current.patchDraft({ q: 'first' }));
    act(() => {
      void result.current.applyFilters();
    });
    await waitFor(() => expect(requests).toHaveLength(1));

    act(() => result.current.patchDraft({ q: 'second' }));
    act(() => {
      void result.current.applyFilters();
    });
    await waitFor(() => expect(requests).toHaveLength(2));

    await act(async () => {
      requests[1].resolve(
        resultResponse({
          ...initialResult,
          orders: [makeOrderView('newer-order')],
        })
      );
    });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.error).toBeNull();

    await act(async () => {
      requests[0].reject(new Error('stale failure'));
    });
    expect(result.current.error).toBeNull();
    expect(result.current.result.orders.map((view) => view.order.id)).toEqual(['newer-order']);
  });

  it('restores the same-tab history search on top of URL-backed page/filters', async () => {
    window.history.replaceState(
      { orderHistorySearch: 'Alice' },
      '',
      '/dashboard/orders/history?status=completed&page=3'
    );
    const fetchMock = vi.fn().mockResolvedValue(resultResponse(initialResult));
    global.fetch = fetchMock;

    const { result } = renderHook(() =>
      useOrderHistoryState(
        makeOptions({
          initialFilters: { q: '', status: 'completed', page: 3 },
        })
      )
    );

    await waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith(
        '/api/orders/history',
        expect.objectContaining({
          method: 'POST',
          body: JSON.stringify({ q: 'Alice', status: 'completed', page: 3 }),
        })
      )
    );
    await waitFor(() => expect(result.current.draft.q).toBe('Alice'));
  });

  it('scrubs free-text q from the URL on a fresh visit without restoring stale search', () => {
    window.history.replaceState(null, '', '/dashboard/orders/history?q=Alice&status=completed');
    const fetchMock = vi.fn();
    global.fetch = fetchMock;

    renderHook(() => useOrderHistoryState(makeOptions()));

    expect(window.location.pathname).toBe('/dashboard/orders/history');
    expect(window.location.search).toBe('?status=completed');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('skips history restoration when the initial filters already carry a search term', () => {
    window.history.replaceState(
      { orderHistorySearch: 'stored' },
      '',
      '/dashboard/orders/history?q=scrubbed'
    );
    const fetchMock = vi.fn();
    global.fetch = fetchMock;

    renderHook(() =>
      useOrderHistoryState(
        makeOptions({
          initialFilters: { q: 'active', page: 1 },
        })
      )
    );

    expect(window.location.search).toBe('');
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
