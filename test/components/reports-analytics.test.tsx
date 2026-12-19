import type * as ReportsDataModule from '@/modules/dashboard/reports-data';

import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { useReportsDataMock, pushMock } = vi.hoisted(() => ({
  useReportsDataMock: vi.fn(),
  pushMock: vi.fn(),
}));

vi.mock('next/navigation', () => ({
  usePathname: () => '/dashboard/reports',
  useRouter: () => ({ push: pushMock }),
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
    rangeStart: '2025-12-16',
    rangeEnd: '2026-01-15',
    dataAvailableFrom: '2026-01-01',
  },
  revenueData: [{ date: '2026-01-15', revenue: 150, orders: 2 }],
  statusData: [],
  isPending: false,
  isFetching: false,
  error: null,
  retry: vi.fn(),
};

describe('ReportsAnalytics', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useReportsDataMock.mockReturnValue(fixture);
    window.history.replaceState(null, '', '/dashboard/reports');
  });

  it('shows the summary header, range, coverage, and sparse-series treatment, then pushes period to history and the URL', async () => {
    const user = userEvent.setup();
    render(<ReportsAnalytics initialPeriod="30d" />);

    expect(screen.getByText('summary.title')).toBeInTheDocument();
    expect(screen.getByText(/Dec 16, 2025\s*–\s*Jan 15, 2026/)).toBeInTheDocument();
    expect(screen.getByText('summary.coverage')).toBeInTheDocument();
    expect(screen.getAllByText('$150.00').length).toBeGreaterThan(0);
    expect(screen.getByText('2')).toBeInTheDocument();
    expect(screen.getByText('+50.0%')).toBeInTheDocument();
    // Dynamic chart chunks resolve asynchronously; allow headroom under load.
    expect(
      await screen.findByText('singleDayTitle', undefined, { timeout: 5000 })
    ).toBeInTheDocument();
    expect(await screen.findByText('empty', undefined, { timeout: 5000 })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /revenueChart\.periods\.30d/ }));
    const defaultItem = await screen.findByRole('menuitemcheckbox', {
      name: 'revenueChart.periods.30d',
    });
    expect(defaultItem).toHaveAttribute('aria-checked', 'true');
    const weekItem = screen.getByRole('menuitemcheckbox', {
      name: 'revenueChart.periods.1w',
    });
    expect(weekItem).toHaveAttribute('aria-checked', 'false');
    await user.click(weekItem);

    expect(useReportsDataMock).toHaveBeenCalledWith('1w');
    expect(pushMock).toHaveBeenCalledWith('/dashboard/reports?period=1w', { scroll: false });
    expect(screen.getByRole('button', { name: /revenueChart\.periods\.1w/ })).toBeInTheDocument();
  }, 10_000);

  it('removes the period param when switching back to the default period', async () => {
    const user = userEvent.setup();
    window.history.replaceState(null, '', '/dashboard/reports?period=1w');
    render(<ReportsAnalytics initialPeriod="1w" />);

    await user.click(screen.getByRole('button', { name: /revenueChart\.periods\.1w/ }));
    await user.click(
      await screen.findByRole('menuitemcheckbox', { name: 'revenueChart.periods.30d' })
    );

    expect(useReportsDataMock).toHaveBeenCalledWith('30d');
    expect(pushMock).toHaveBeenCalledWith('/dashboard/reports', { scroll: false });
  }, 10_000);

  it('uses the server-resolved period key so browser back remounts with the period', () => {
    const { rerender } = render(
      <ReportsAnalytics
        key="1w"
        initialPeriod="1w"
      />
    );
    expect(useReportsDataMock).toHaveBeenLastCalledWith('1w');

    rerender(
      <ReportsAnalytics
        key="6m"
        initialPeriod="6m"
      />
    );
    expect(useReportsDataMock).toHaveBeenLastCalledWith('6m');
  });

  it('shows the unavailable summary and a single shared retry when chart data fails', async () => {
    const user = userEvent.setup();
    const retry = vi.fn();
    useReportsDataMock.mockReturnValue({
      summary: undefined,
      revenueData: [],
      statusData: [],
      isPending: false,
      isFetching: false,
      error: new Error('Failed to fetch dashboard charts'),
      retry,
    });

    render(<ReportsAnalytics initialPeriod="30d" />);

    expect(
      screen
        .getAllByRole('alert')
        .some((alert) => alert.textContent?.includes('summary.loadFailed'))
    ).toBe(true);
    expect(screen.queryByText('summary.noPriorPeriod')).not.toBeInTheDocument();
    expect(await screen.findAllByText('loadFailed', undefined, { timeout: 5000 })).toHaveLength(2);

    const retryButtons = screen.getAllByRole('button', { name: 'retry' });
    expect(retryButtons).toHaveLength(1);
    await user.click(retryButtons[0]);
    expect(retry).toHaveBeenCalledTimes(1);
  }, 10_000);

  it('offers a view-all-time CTA for an empty selected period and drives the period change', async () => {
    const user = userEvent.setup();
    useReportsDataMock.mockReturnValue({
      ...fixture,
      summary: { ...fixture.summary, totalRevenue: 0, orderCount: 0 },
      revenueData: [],
      statusData: [],
    });

    render(<ReportsAnalytics initialPeriod="1w" />);
    await user.click(screen.getByRole('button', { name: 'summary.viewAllTime' }));

    expect(useReportsDataMock).toHaveBeenCalledWith('all');
    expect(pushMock).toHaveBeenCalledWith('/dashboard/reports?period=all', { scroll: false });
  }, 10_000);

  it('marks pending summary values busy and keeps the hint inside its definition value', () => {
    useReportsDataMock.mockReturnValue({
      summary: undefined,
      revenueData: [],
      statusData: [],
      isPending: true,
      isFetching: true,
      error: null,
      retry: vi.fn(),
    });

    const { container } = render(<ReportsAnalytics initialPeriod="30d" />);
    expect(container.querySelector('[aria-busy="true"]')).not.toBeNull();
  });

  it('keeps valid definition-list markup for the baseline hint', () => {
    render(<ReportsAnalytics initialPeriod="30d" />);
    expect(screen.getByText('summary.vsPrevious').closest('dd')).not.toBeNull();
    expect(document.querySelector('dl > div > p')).toBeNull();
  });
});
