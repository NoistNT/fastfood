import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { useDashboardChartsMock } = vi.hoisted(() => ({
  useDashboardChartsMock: vi.fn(),
}));

vi.mock('next/navigation', () => ({
  usePathname: () => '/dashboard/reports',
}));

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
  useLocale: () => 'en',
}));

vi.mock('@/modules/core/hooks/use-dashboard-charts', () => ({
  useDashboardCharts: useDashboardChartsMock,
}));

import { ReportsAnalytics } from '@/modules/dashboard/components/reports-analytics';

const fixture = {
  data: {
    data: {
      summary: {
        totalRevenue: 150,
        orderCount: 2,
        previousRevenue: 100,
        revenueChange: 0.5,
      },
      revenueData: [{ date: '2026-01-15', revenue: 150, orders: 2 }],
      statusData: [],
    },
  },
  isPending: false,
  isError: false,
  refetch: vi.fn(),
};

describe('ReportsAnalytics', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useDashboardChartsMock.mockReturnValue(fixture);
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

    expect(useDashboardChartsMock).toHaveBeenCalledWith('1w');
    await waitFor(() => expect(window.location.search).toBe('?period=1w'));
    expect(screen.getByRole('button', { name: /revenueChart\.periods\.1w/ })).toBeInTheDocument();
  }, 10_000);

  it('shows the unavailable summary and chart error state when chart data fails', async () => {
    useDashboardChartsMock.mockReturnValue({
      data: undefined,
      isPending: false,
      isError: true,
      refetch: vi.fn(),
    });

    render(<ReportsAnalytics initialPeriod="30d" />);

    expect(screen.getAllByText('summary.unavailable').length).toBeGreaterThan(0);
    expect(await screen.findAllByText('loadFailed', undefined, { timeout: 5000 })).toHaveLength(2);
  }, 10_000);
});
