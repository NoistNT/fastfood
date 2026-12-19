import type { ReactNode } from 'react';

import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { useDashboardChartsMock } = vi.hoisted(() => ({
  useDashboardChartsMock: vi.fn(),
}));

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

vi.mock('@/modules/core/hooks/use-dashboard-charts', () => ({
  useDashboardCharts: useDashboardChartsMock,
}));

import { OrdersStatusChart } from '@/modules/dashboard/components/orders-status-chart';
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

describe('OrdersStatusChart', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('uses the shared error state with refetch', async () => {
    const user = userEvent.setup();
    const refetch = vi.fn();
    useDashboardChartsMock.mockReturnValue({
      data: undefined,
      isPending: false,
      isError: true,
      refetch,
    });

    render(<OrdersStatusChart period="30d" />);

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Features.dashboard.reports.statusChart.loadFailed'
    );
    await user.click(screen.getByRole('button', { name: 'Features.dashboard.reports.retry' }));
    expect(refetch).toHaveBeenCalledTimes(1);
  });

  it('uses the shared empty state', () => {
    useDashboardChartsMock.mockReturnValue({
      data: { data: { statusData: [] } },
      isPending: false,
      isError: false,
      refetch: vi.fn(),
    });

    render(<OrdersStatusChart period="30d" />);

    expect(screen.getByText('Features.dashboard.reports.statusChart.empty')).toBeInTheDocument();
  });

  it('translates known statuses and passes unknown values through', () => {
    useDashboardChartsMock.mockReturnValue({
      data: {
        data: {
          statusData: [
            { status: 'pending', count: 2 },
            { status: 'mystery', count: 1 },
          ],
        },
      },
      isPending: false,
      isError: false,
      refetch: vi.fn(),
    });

    render(<OrdersStatusChart period="30d" />);

    expect(screen.getByText('Features.dashboard.table.row.status.pending')).toBeInTheDocument();
    expect(screen.getByText('mystery')).toBeInTheDocument();
  });
});
