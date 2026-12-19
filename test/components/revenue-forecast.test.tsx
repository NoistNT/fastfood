import type * as ReportsDataModule from '@/modules/dashboard/reports-data';

import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { useReportsForecastMock } = vi.hoisted(() => ({
  useReportsForecastMock: vi.fn(),
}));

let mockLocale = 'en';

vi.mock('next-intl', () => ({
  useTranslations: (namespace?: string) => (key: string, values?: Record<string, unknown>) => {
    const dict = mockLocale === 'es' ? es : en;
    const path = `${namespace ? `${namespace}.` : ''}${key}`.split('.');
    let value: unknown = dict;
    for (const part of path) {
      value =
        typeof value === 'object' && value !== null
          ? (value as Record<string, unknown>)[part]
          : undefined;
    }
    let text = typeof value === 'string' ? value : path.join('.');
    if (values) {
      for (const [name, replacement] of Object.entries(values)) {
        text = text.replaceAll(`{${name}}`, String(replacement));
      }
    }
    return text;
  },
  useLocale: () => mockLocale,
}));

vi.mock('@/modules/dashboard/reports-data', async (importOriginal) => {
  const actual = await importOriginal<typeof ReportsDataModule>();
  return { ...actual, useReportsForecast: useReportsForecastMock };
});

import { RevenueForecast } from '@/modules/dashboard/components/revenue-forecast';
import en from '@/messages/en.json';
import es from '@/messages/es.json';

const forecastFixture = {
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
};

describe('RevenueForecast', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockLocale = 'en';
    useReportsForecastMock.mockReturnValue({
      forecast: forecastFixture,
      isPending: false,
      isFetching: false,
      error: null,
      retry: vi.fn(),
    });
  });

  it('labels the fixed 30-day window, basis dates, and independent scope', () => {
    const { container } = render(<RevenueForecast />);

    expect(screen.getByText('Revenue forecast')).toBeInTheDocument();
    expect(
      screen.getByText('Next 30 days (fixed window), independent of the selected period.')
    ).toBeInTheDocument();
    const basis = screen.getByText(/vs prior 30 days/);
    expect(basis).toHaveTextContent(/Dec 17, 2025\s*–\s*Jan 15, 2026/);
    expect(basis).toHaveTextContent(/Nov 17\s*–\s*Dec 16, 2025/);
    expect(basis).toHaveTextContent(/Jan 16\s*–\s*Feb 14, 2026/);
    expect(screen.getByText('Last 30 days')).toBeInTheDocument();
    expect(screen.getByText('Prior 30 days')).toBeInTheDocument();
    expect(screen.getByText('Next 30 days (projected)')).toBeInTheDocument();
    expect(screen.getByText('Growth rate')).toBeInTheDocument();
    expect(screen.getByText('+50.0%')).toBeInTheDocument();
    expect(screen.getByText('$150.00')).toBeInTheDocument();
    expect(container.querySelector('.grid-cols-2')).not.toBeNull();
  });

  it('formats the growth rate and revenue amounts with the viewer locale', () => {
    mockLocale = 'es';
    render(<RevenueForecast />);

    expect(screen.getByText(/50,0\s*%/)).toBeInTheDocument();
    expect(screen.queryByText('+50.0%')).not.toBeInTheDocument();
    expect(screen.getByText('Últimos 30 días')).toBeInTheDocument();
    expect(screen.getByText(/150,00\s*US\$/)).toBeInTheDocument();
    expect(screen.getByText(/100,00\s*US\$/)).toBeInTheDocument();
    expect(screen.queryByText('$150.00')).not.toBeInTheDocument();
  });

  it('shows the no-baseline state instead of a growth percentage', () => {
    useReportsForecastMock.mockReturnValue({
      forecast: {
        ...forecastFixture,
        growthRate: null,
        projectedRevenue: null,
        trend: null,
      },
      isPending: false,
      isFetching: false,
      error: null,
      retry: vi.fn(),
    });

    render(<RevenueForecast />);

    expect(screen.getByText('No prior period to compare')).toBeInTheDocument();
    expect(screen.getAllByText('—').length).toBe(2);
  });

  it('renders loading and error states with its own retry', async () => {
    const user = userEvent.setup();
    const retry = vi.fn();
    useReportsForecastMock.mockReturnValue({
      forecast: undefined,
      isPending: false,
      isFetching: false,
      error: new Error('failed'),
      retry,
    });

    const { rerender } = render(<RevenueForecast />);
    await user.click(screen.getByRole('button', { name: 'Try again' }));
    expect(retry).toHaveBeenCalledTimes(1);

    rerender(<RevenueForecast showRetry={false} />);
    expect(screen.getByRole('alert')).toHaveTextContent('Could not load revenue forecast.');
    expect(screen.queryByRole('button')).not.toBeInTheDocument();

    useReportsForecastMock.mockReturnValue({
      forecast: undefined,
      isPending: true,
      isFetching: true,
      error: null,
      retry,
    });
    rerender(<RevenueForecast />);
    expect(screen.getByRole('status')).toHaveTextContent('Loading chart data…');
  });
});
