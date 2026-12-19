import type { ReactNode } from 'react';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  reportsChartKey,
  useReportsData,
  useReportsForecast,
} from '@/modules/dashboard/reports-data';

function createWrapper(retry: boolean = false) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: retry ? 1 : false, retryDelay: 0 } },
  });
  return function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  };
}

function makePayload(period: '1w' | '30d') {
  return {
    revenueData: [{ date: '2026-01-15', revenue: 150, orders: 2 }],
    statusData: [{ status: 'completed', count: 2 }],
    forecast: {
      currentRevenue: 150,
      previousRevenue: 100,
      growthRate: 0.5,
      projectedRevenue: 225,
      trend: 'up' as const,
      window: {
        previousStart: '2025-11-17',
        previousEnd: '2025-12-16',
        currentStart: '2025-12-17',
        currentEnd: '2026-01-15',
        nextStart: '2026-01-16',
        nextEnd: '2026-02-14',
      },
    },
    summary: {
      totalRevenue: 150,
      orderCount: 2,
      previousRevenue: 100,
      revenueChange: 0.5,
      rangeStart: '2026-01-08',
      rangeEnd: '2026-01-15',
      dataAvailableFrom: '2026-01-08',
    },
    period,
  };
}

function mockFetchPayload(payload: unknown) {
  return {
    ok: true,
    json: () => Promise.resolve({ data: payload }),
  };
}

describe('reports data module', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('keys queries by period, passes an abort signal, and returns chart slices', async () => {
    const payload = makePayload('1w');
    const fetchMock = vi.fn().mockResolvedValue(mockFetchPayload(payload));
    vi.stubGlobal('fetch', fetchMock);

    expect(reportsChartKey('1w')).toEqual(['dashboard', 'charts', '1w']);

    const { result } = renderHook(() => useReportsData('1w'), {
      wrapper: createWrapper(),
    });

    await waitFor(() => expect(result.current.isPending).toBe(false));
    expect(fetchMock).toHaveBeenCalledWith('/api/dashboard/charts?period=1w', {
      signal: expect.any(AbortSignal),
    });
    expect(result.current.summary).toEqual(payload.summary);
    expect(result.current.revenueData).toEqual(payload.revenueData);
    expect(result.current.statusData).toEqual(payload.statusData);
    expect(result.current.error).toBeNull();
    expect(result.current.isFetching).toBe(false);
    expect(result.current.retry).toEqual(expect.any(Function));
  });

  it('surfaces non-ok responses as an error slice with empty data defaults', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: false, status: 500 });
    vi.stubGlobal('fetch', fetchMock);

    const { result } = renderHook(() => useReportsData('30d'), {
      wrapper: createWrapper(true),
    });

    await waitFor(() => expect(result.current.error).not.toBeNull());
    expect(result.current.isPending).toBe(false);
    expect(result.current.error?.message).toBe('Failed to fetch dashboard charts');
    expect(result.current.summary).toBeUndefined();
    expect(result.current.revenueData).toEqual([]);
    expect(result.current.statusData).toEqual([]);
    // Outages surface immediately with one manual retry; no background backoff.
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('refetches when retry is called after a failed request', async () => {
    const payload = makePayload('1w');
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({ ok: false, status: 500 })
      .mockResolvedValueOnce(mockFetchPayload(payload));
    vi.stubGlobal('fetch', fetchMock);

    const { result } = renderHook(() => useReportsData('1w'), {
      wrapper: createWrapper(),
    });

    await waitFor(() => expect(result.current.error).not.toBeNull());
    act(() => result.current.retry());
    await waitFor(() => expect(result.current.summary).toEqual(payload.summary));
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('aborts the in-flight request on unmount', async () => {
    let signal: AbortSignal | undefined;
    const fetchMock = vi.fn((_url: string, init?: RequestInit) => {
      signal = init?.signal ?? undefined;
      return new Promise(() => {});
    });
    vi.stubGlobal('fetch', fetchMock);

    const { unmount } = renderHook(() => useReportsData('30d'), {
      wrapper: createWrapper(),
    });
    await waitFor(() => expect(fetchMock).toHaveBeenCalled());

    unmount();
    await waitFor(() => expect(signal?.aborted).toBe(true));
  });

  it('uses the fixed forecast period and shares its cached query with the 30d chart period', async () => {
    const payload = makePayload('30d');
    const fetchMock = vi.fn().mockResolvedValue(mockFetchPayload(payload));
    vi.stubGlobal('fetch', fetchMock);

    const { result } = renderHook(
      () => ({ data: useReportsData('30d'), forecast: useReportsForecast() }),
      { wrapper: createWrapper() }
    );

    await waitFor(() => expect(result.current.data.isPending).toBe(false));
    await waitFor(() => expect(result.current.forecast.isPending).toBe(false));

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith('/api/dashboard/charts?period=30d', {
      signal: expect.any(AbortSignal),
    });
    expect(result.current.forecast.forecast).toEqual(payload.forecast);
    expect(result.current.forecast.error).toBeNull();
    expect(result.current.forecast.retry).toEqual(expect.any(Function));
  });
});
