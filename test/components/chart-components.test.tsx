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

import {
  buildStatusChartModel,
  OrdersStatusChart,
  STATUS_CHART_COLORS,
} from '@/modules/dashboard/components/orders-status-chart';
import { ORDER_STATUS } from '@/modules/orders/types';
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

describe('status chart model', () => {
  it('sorts workflow order, omits zero buckets, and assigns semantic colors', () => {
    const model = buildStatusChartModel([
      { status: 'cancelled', count: 1 },
      { status: 'ready', count: 0 },
      { status: 'completed', count: 2 },
      { status: 'preparing', count: 3 },
      { status: 'pending', count: 4 },
      { status: 'mystery', count: 1 },
    ]);

    expect(model.map((item) => item.status)).toEqual([
      ORDER_STATUS.PENDING,
      ORDER_STATUS.PREPARING,
      ORDER_STATUS.COMPLETED,
      ORDER_STATUS.CANCELLED,
      'mystery',
    ]);
    expect(model.map((item) => item.color)).toEqual([
      'hsl(var(--warning))',
      'hsl(var(--info))',
      'hsl(var(--success))',
      'hsl(var(--destructive))',
      'hsl(var(--muted-foreground))',
    ]);
    expect(STATUS_CHART_COLORS[ORDER_STATUS.READY]).toBe('hsl(var(--primary))');
  });

  it('rounds integer shares with largest remainder so they sum to 100%', () => {
    const model = buildStatusChartModel([
      { status: 'pending', count: 1 },
      { status: 'preparing', count: 1 },
      { status: 'ready', count: 1 },
      { status: 'completed', count: 1 },
      { status: 'cancelled', count: 1 },
      { status: 'mystery', count: 1 },
    ]);

    expect(model.map((item) => item.share)).toEqual([17, 17, 17, 17, 16, 16]);
    expect(model.reduce((sum, item) => sum + item.share, 0)).toBe(100);
  });

  it('keeps a single status at 100%', () => {
    const model = buildStatusChartModel([{ status: 'ready', count: 5 }]);
    expect(model).toEqual([
      {
        status: 'ready',
        count: 5,
        share: 100,
        color: 'hsl(var(--primary))',
        known: true,
      },
    ]);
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

  it('renders an accessible chart label, counts, and shares for known and unknown statuses', () => {
    render(
      <OrdersStatusChart
        statusData={[
          { status: 'mystery', count: 1 },
          { status: 'pending', count: 2 },
          { status: 'completed', count: 0 },
        ]}
        isPending={false}
        error={null}
        onRetry={vi.fn()}
      />
    );

    expect(screen.getByRole('figure')).toHaveAccessibleName(
      'Features.dashboard.reports.statusChart.title'
    );
    expect(
      screen.getByRole('img', { name: 'Features.dashboard.reports.statusChart.chartAria' })
    ).toBeInTheDocument();
    expect(
      screen.getAllByText('Features.dashboard.table.row.status.pending').length
    ).toBeGreaterThan(0);
    expect(screen.getAllByText('mystery').length).toBeGreaterThan(0);
    expect(
      screen.queryByText('Features.dashboard.table.row.status.completed')
    ).not.toBeInTheDocument();
    expect(screen.getAllByText('2').length).toBeGreaterThan(0);
    expect(screen.getAllByText('67%').length).toBeGreaterThan(0);
    expect(screen.getAllByText('33%').length).toBeGreaterThan(0);
  });

  it('announces loading state with aria-busy and status', () => {
    render(
      <OrdersStatusChart
        statusData={[]}
        isPending
        error={null}
        onRetry={vi.fn()}
      />
    );

    expect(screen.getByRole('status')).toHaveAttribute('aria-busy', 'true');
    expect(screen.getByText('Features.dashboard.reports.loading')).toBeInTheDocument();
  });
});
