import type { ReactNode } from 'react';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { dashboardChartKey, useDashboardCharts } from '@/modules/core/hooks/use-dashboard-charts';

function createWrapper() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  };
}

const payload = {
  data: {
    revenueData: [{ date: '2026-01-15', revenue: 150, orders: 2 }],
    statusData: [{ status: 'completed', count: 2 }],
    forecast: {
      currentRevenue: 150,
      previousRevenue: 100,
      growthRate: 0.5,
      projectedRevenue: 225,
      trend: 'up' as const,
    },
    summary: {
      totalRevenue: 150,
      orderCount: 2,
      previousRevenue: 100,
      revenueChange: 0.5,
    },
    period: '1w' as const,
  },
};

describe('useDashboardCharts', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('keys the query by period and passes an abort signal to fetch', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: () => Promise.resolve(payload),
    });
    vi.stubGlobal('fetch', fetchMock);

    expect(dashboardChartKey('1w')).toEqual(['dashboard', 'charts', '1w']);

    const { result } = renderHook(() => useDashboardCharts('1w'), {
      wrapper: createWrapper(),
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(fetchMock).toHaveBeenCalledWith('/api/dashboard/charts?period=1w', {
      signal: expect.any(AbortSignal),
    });
    expect(result.current.data).toEqual(payload);
  });

  it('surfaces non-ok responses as errors', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: false, status: 500 });
    vi.stubGlobal('fetch', fetchMock);

    const { result } = renderHook(() => useDashboardCharts('30d'), {
      wrapper: createWrapper(),
    });

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.error?.message).toBe('Failed to fetch dashboard charts');
  });

  it('aborts the in-flight request on unmount', async () => {
    let signal: AbortSignal | undefined;
    const fetchMock = vi.fn((_url: string, init?: RequestInit) => {
      signal = init?.signal ?? undefined;
      return new Promise(() => {});
    });
    vi.stubGlobal('fetch', fetchMock);

    const { unmount } = renderHook(() => useDashboardCharts('30d'), {
      wrapper: createWrapper(),
    });
    await waitFor(() => expect(fetchMock).toHaveBeenCalled());

    unmount();
    await waitFor(() => expect(signal?.aborted).toBe(true));
  });
});
