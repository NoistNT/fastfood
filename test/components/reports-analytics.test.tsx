import type * as ReportsDataModule from '@/modules/dashboard/reports-data';

import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { useReportsDataMock } = vi.hoisted(() => ({
  useReportsDataMock: vi.fn(),
}));

vi.mock('next/navigation', () => ({
  usePathname: () => '/dashboard/reports',
}));

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
  useLocale: () => 'en',
}));

vi.mock('@/modules/dashboard/reports-data', async (importOriginal) => {
  const actual = await importOriginal<typeof ReportsDataModule>();
  return { ...actual, useReportsData: useReportsDataMock };
});

import { ReportsAnalytics } from '@/modules/dashboard/components/reports-analytics';

const fixture = {
  summary: {
    totalRevenue: 150,
    orderCount: 2,
    previousRevenue: 100,
    revenueChange: 0.5,
  },
  revenueData: [{ date: '2026-01-15', revenue: 150, orders: 2 }],
  statusData: [],
  isPending: false,
  error: null,
  retry: vi.fn(),
};

describe('ReportsAnalytics', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useReportsDataMock.mockReturnValue(fixture);
    window.history.replaceState(null, '', '/dashboard/reports');
  });

  it('shows the summary header and sparse-series treatment, then syncs period to the URL', async () => {
    const user = userEvent.setup();
    render(<ReportsAnalytics initialPeriod="30d" />);

    expect(screen.getByText('summary.title')).toBeInTheDocument();
    expect(screen.getAllByText('$150.00').length).toBeGreaterThan(0);
    expect(screen.getByText('2')).toBeInTheDocument();
    expect(screen.getByText('+50.0%')).toBeInTheDocument();
    // Dynamic chart chunks resolve asynchronously; allow headroom under load.
    expect(
      await screen.findByText('singleDayTitle', undefined, { timeout: 5000 })
    ).toBeInTheDocument();
    expect(await screen.findByText('empty', undefined, { timeout: 5000 })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /revenueChart\.periods\.30d/ }));
    await user.click(await screen.findByRole('menuitem', { name: 'revenueChart.periods.1w' }));

    expect(useReportsDataMock).toHaveBeenCalledWith('1w');
    await waitFor(() => expect(window.location.search).toBe('?period=1w'));
    expect(screen.getByRole('button', { name: /revenueChart\.periods\.1w/ })).toBeInTheDocument();
  }, 10_000);

  it('removes the period param when switching back to the default period', async () => {
    const user = userEvent.setup();
    window.history.replaceState(null, '', '/dashboard/reports?period=1w');
    render(<ReportsAnalytics initialPeriod="1w" />);

    await user.click(screen.getByRole('button', { name: /revenueChart\.periods\.1w/ }));
    await user.click(await screen.findByRole('menuitem', { name: 'revenueChart.periods.30d' }));

    expect(useReportsDataMock).toHaveBeenCalledWith('30d');
    await waitFor(() => expect(window.location.search).toBe(''));
  }, 10_000);

  it('shows the unavailable summary and chart error states with shared retry when chart data fails', async () => {
    const user = userEvent.setup();
    const retry = vi.fn();
    useReportsDataMock.mockReturnValue({
      summary: undefined,
      revenueData: [],
      statusData: [],
      isPending: false,
      error: new Error('Failed to fetch dashboard charts'),
      retry,
    });

    render(<ReportsAnalytics initialPeriod="30d" />);

    expect(screen.getAllByText('summary.unavailable').length).toBeGreaterThan(0);
    expect(await screen.findAllByText('loadFailed', undefined, { timeout: 5000 })).toHaveLength(2);

    const retryButtons = screen.getAllByRole('button', { name: 'retry' });
    await user.click(retryButtons[0]);
    expect(retry).toHaveBeenCalledTimes(1);
  }, 10_000);
});
