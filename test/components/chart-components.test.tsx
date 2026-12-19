import type { ReactNode } from 'react';

import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

vi.mock('next-intl', () => ({
  useLocale: () => 'en',
  useTranslations: (namespace: string) =>
    Object.assign((key: string) => `${namespace}.${key}`, { has: () => true }),
}));

vi.mock('recharts', () => {
  const PassThrough = ({ children }: { children?: ReactNode }) => <div>{children}</div>;
  return {
    ResponsiveContainer: PassThrough,
    LineChart: PassThrough,
    Line: () => null,
    XAxis: () => null,
    YAxis: () => null,
    CartesianGrid: () => null,
    Tooltip: () => null,
    PieChart: PassThrough,
    Pie: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
    Cell: () => null,
    Legend: () => null,
  };
});

import { OrdersStatusChart } from '@/modules/dashboard/components/orders-status-chart';
import { RevenueChart } from '@/modules/dashboard/components/revenue-chart';
import { ChartEmpty, ChartError } from '@/modules/dashboard/components/chart-primitives';

describe('chart presentation primitives', () => {
  it('renders the shared error state and triggers retry', async () => {
    const user = userEvent.setup();
    const onRetry = vi.fn();
    render(
      <ChartError
        message="load failed"
        retryLabel="retry"
        onRetry={onRetry}
      />
    );

    expect(screen.getByRole('alert')).toHaveTextContent('load failed');
    await user.click(screen.getByRole('button', { name: 'retry' }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('renders the shared empty state', () => {
    render(<ChartEmpty message="no data" />);
    expect(screen.getByText('no data')).toBeInTheDocument();
  });
});

describe('RevenueChart', () => {
  it('renders the loading skeleton while pending', () => {
    render(
      <RevenueChart
        revenueData={[]}
        isPending
        error={null}
        onRetry={vi.fn()}
      />
    );

    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.queryByRole('figure')).not.toBeInTheDocument();
  });

  it('uses the shared error state with retry', async () => {
    const user = userEvent.setup();
    const onRetry = vi.fn();
    render(
      <RevenueChart
        revenueData={[]}
        isPending={false}
        error={new Error('failed')}
        onRetry={onRetry}
      />
    );

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Features.dashboard.reports.revenueChart.loadFailed'
    );
    await user.click(screen.getByRole('button', { name: 'Features.dashboard.reports.retry' }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('uses the shared empty state', () => {
    render(
      <RevenueChart
        revenueData={[]}
        isPending={false}
        error={null}
        onRetry={vi.fn()}
      />
    );

    expect(screen.getByText('Features.dashboard.reports.revenueChart.empty')).toBeInTheDocument();
  });

  it('renders the single-day callout instead of a trend line', () => {
    render(
      <RevenueChart
        revenueData={[{ date: '2026-01-15', revenue: 150, orders: 1 }]}
        isPending={false}
        error={null}
        onRetry={vi.fn()}
      />
    );

    expect(
      screen.getByText('Features.dashboard.reports.revenueChart.singleDayTitle')
    ).toBeInTheDocument();
    expect(screen.getAllByText('$150.00').length).toBeGreaterThan(0);
    expect(
      screen.getByText('Features.dashboard.reports.revenueChart.singleDayDetail')
    ).toBeInTheDocument();
  });

  it('renders multi-day points and the accessible data table from props', () => {
    render(
      <RevenueChart
        revenueData={[
          { date: '2026-01-15', revenue: 150, orders: 2 },
          { date: '2026-01-16', revenue: 200, orders: 3 },
        ]}
        isPending={false}
        error={null}
        onRetry={vi.fn()}
      />
    );

    expect(screen.getByRole('figure')).toHaveAccessibleName(
      'Features.dashboard.reports.revenueChart.title'
    );
    expect(screen.getAllByRole('row')).toHaveLength(3);
    expect(screen.getByText('$200.00')).toBeInTheDocument();
  });
});

describe('OrdersStatusChart', () => {
  it('uses the shared error state with retry', async () => {
    const user = userEvent.setup();
    const onRetry = vi.fn();
    render(
      <OrdersStatusChart
        statusData={[]}
        isPending={false}
        error={new Error('failed')}
        onRetry={onRetry}
      />
    );

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Features.dashboard.reports.statusChart.loadFailed'
    );
    await user.click(screen.getByRole('button', { name: 'Features.dashboard.reports.retry' }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('uses the shared empty state', () => {
    render(
      <OrdersStatusChart
        statusData={[]}
        isPending={false}
        error={null}
        onRetry={vi.fn()}
      />
    );

    expect(screen.getByText('Features.dashboard.reports.statusChart.empty')).toBeInTheDocument();
  });

  it('translates known statuses and passes unknown values through', () => {
    render(
      <OrdersStatusChart
        statusData={[
          { status: 'pending', count: 2 },
          { status: 'mystery', count: 1 },
        ]}
        isPending={false}
        error={null}
        onRetry={vi.fn()}
      />
    );

    expect(screen.getByText('Features.dashboard.table.row.status.pending')).toBeInTheDocument();
    expect(screen.getByText('mystery')).toBeInTheDocument();
  });
});
