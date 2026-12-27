import type { ReactNode } from 'react';

import { render, screen } from '@testing-library/react';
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
  };
});

import { ChartEmpty, ChartError } from '@/modules/dashboard/components/chart-primitives';
import { OrdersStatusChart } from '@/modules/dashboard/components/orders-status-chart';
import { RevenueChart } from '@/modules/dashboard/components/revenue-chart';
import {
  buildStatusChartModel,
  normalizeStatusData,
  STATUS_CHART_COLORS,
} from '@/modules/dashboard/status-data';
import { OrderStatusBadge } from '@/modules/orders/components/order-status-badge';
import {
  ORDER_STATUS_PRESENTATION,
  ORDER_STATUS_WORKFLOW,
} from '@/modules/orders/status-presentation';
import { ORDER_STATUS, type OrderStatus } from '@/modules/orders/types';

describe('chart presentation primitives', () => {
  it('renders the shared message-only error state without its own retry', () => {
    render(<ChartError message="load failed" />);

    expect(screen.getByRole('alert')).toHaveTextContent('load failed');
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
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
      />
    );

    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.queryByRole('figure')).not.toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveAttribute('aria-busy', 'true');
  });

  it('uses the shared message-only error state', () => {
    render(
      <RevenueChart
        revenueData={[]}
        isPending={false}
        error={new Error('failed')}
      />
    );

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Features.dashboard.reports.revenueChart.loadFailed'
    );
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('uses the shared empty state', () => {
    render(
      <RevenueChart
        revenueData={[]}
        isPending={false}
        error={null}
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
      'hsl(var(--pending))',
      'hsl(var(--info))',
      'hsl(var(--completed))',
      'hsl(var(--destructive))',
      'hsl(var(--muted-foreground))',
    ]);
    expect(STATUS_CHART_COLORS[ORDER_STATUS.READY]).toBe('hsl(var(--success))');
  });

  it('shares workflow order, labels, chip treatments, and chart colors from one presentation map', () => {
    const expectedByStatus: Record<
      OrderStatus,
      { tone: string; badgeVariant: string; chartColor: string }
    > = {
      pending: {
        tone: 'pending',
        badgeVariant: 'pending',
        chartColor: 'hsl(var(--pending))',
      },
      preparing: {
        tone: 'info',
        badgeVariant: 'info',
        chartColor: 'hsl(var(--info))',
      },
      ready: {
        tone: 'success',
        badgeVariant: 'success',
        chartColor: 'hsl(var(--success))',
      },
      completed: {
        tone: 'completed',
        badgeVariant: 'completed',
        chartColor: 'hsl(var(--completed))',
      },
      cancelled: {
        tone: 'destructive',
        badgeVariant: 'destructive',
        chartColor: 'hsl(var(--destructive))',
      },
    };
    const expectedWorkflow: OrderStatus[] = [
      ORDER_STATUS.PENDING,
      ORDER_STATUS.PREPARING,
      ORDER_STATUS.READY,
      ORDER_STATUS.COMPLETED,
      ORDER_STATUS.CANCELLED,
    ];

    expect([...ORDER_STATUS_WORKFLOW]).toEqual(expectedWorkflow);
    expect(Object.values(ORDER_STATUS)).toEqual(expectedWorkflow);

    const expectedChipClasses: Record<OrderStatus, string[]> = {
      pending: ['border-pending/40', 'bg-pending/15', 'text-foreground'],
      preparing: ['border-info/40', 'bg-info/10', 'text-foreground'],
      ready: ['border-success/40', 'bg-success/10', 'font-semibold', 'text-foreground'],
      completed: ['border-completed/40', 'bg-transparent', 'text-completed'],
      cancelled: ['border-destructive/40', 'bg-destructive/10', 'text-destructive'],
    };

    for (const status of expectedWorkflow) {
      const { tone, badgeVariant, chartColor } = expectedByStatus[status];
      const presentation = ORDER_STATUS_PRESENTATION[status];
      expect(presentation).toMatchObject({
        status,
        labelKey: `status.${status}`,
        tone,
        badgeVariant,
        toneClass: `text-${tone}`,
        chartColor,
      });
      expect(STATUS_CHART_COLORS[status]).toBe(chartColor);

      const { container, unmount } = render(<OrderStatusBadge status={status} />);
      const badge = container.querySelector('[data-slot="badge"]');
      expect(badge).toHaveClass(
        'text-xs',
        ...presentation.chipClass.split(/\s+/),
        ...expectedChipClasses[status]
      );
      expect(badge).toHaveTextContent(`Features.dashboard.table.row.status.${status}`);
      const dot = badge?.querySelector('span[aria-hidden="true"]');
      expect(dot).toHaveClass(...presentation.dotClass.split(/\s+/));
      unmount();
    }
  });

  it('keeps chart model payloads serializable', () => {
    const model = buildStatusChartModel([
      { status: ORDER_STATUS.PENDING, count: 1 },
      { status: ORDER_STATUS.READY, count: 2 },
    ]);

    expect(JSON.parse(JSON.stringify(model))).toEqual(model);
  });

  it('shares workflow normalization with the charts API', () => {
    expect(
      normalizeStatusData([
        { status: 'cancelled', count: 2 },
        { status: 'completed', count: 0 },
        { status: 'ready', count: 1 },
        { status: 'pending', count: 3 },
      ])
    ).toEqual([
      { status: 'pending', count: 3 },
      { status: 'ready', count: 1 },
      { status: 'cancelled', count: 2 },
    ]);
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
        color: 'hsl(var(--success))',
        known: true,
      },
    ]);
  });
});

describe('OrdersStatusChart', () => {
  it('uses the shared message-only error state', () => {
    render(
      <OrdersStatusChart
        statusData={[]}
        isPending={false}
        error={new Error('failed')}
      />
    );

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Features.dashboard.reports.statusChart.loadFailed'
    );
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('uses the shared empty state', () => {
    render(
      <OrdersStatusChart
        statusData={[]}
        isPending={false}
        error={null}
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
      />
    );

    expect(screen.getByRole('status')).toHaveAttribute('aria-busy', 'true');
    expect(screen.getByText('Features.dashboard.reports.loading')).toBeInTheDocument();
  });
});
