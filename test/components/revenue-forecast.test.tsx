import type * as ReportsDataModule from '@/modules/dashboard/reports-data';

import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { useReportsForecastMock } = vi.hoisted(() => ({
  useReportsForecastMock: vi.fn(),
}));

let mockLocale = 'en';

const translations: Record<string, string> = {
  'Features.dashboard.reports.forecast.title': 'Revenue forecast',
  'Features.dashboard.reports.forecast.description':
    'Next 30 days (fixed window), independent of the selected period.',
  'Features.dashboard.reports.forecast.basis':
    'Last 30 days {currentRange} vs prior 30 days {previousRange}; next 30 days {nextRange} projected.',
  'Features.dashboard.reports.forecast.current': 'Last 30 days',
  'Features.dashboard.reports.forecast.previous': 'Prior 30 days',
  'Features.dashboard.reports.forecast.projected': 'Next 30 days (projected)',
  'Features.dashboard.reports.forecast.growthRate': 'Growth rate',
  'Features.dashboard.reports.forecast.noBaseline': 'No prior period to compare',
  'Features.dashboard.reports.forecast.loadFailed': 'Could not load revenue forecast.',
  'Features.dashboard.reports.forecast.trend': 'Trend',
  'Features.dashboard.reports.forecast.growing': 'Growing',
  'Features.dashboard.reports.forecast.declining': 'Declining',
  'Features.dashboard.reports.forecast.stable': 'Stable',
  'Features.dashboard.reports.summary.unavailable': '—',
  'Features.dashboard.reports.retry': 'Try again',
  'Features.dashboard.reports.loading': 'Loading chart data…',
};

const esTranslations: Record<string, string> = {
  ...translations,
  'Features.dashboard.reports.forecast.current': 'Últimos 30 días',
  'Features.dashboard.reports.forecast.description':
    'Próximos 30 días (ventana fija), independiente del período seleccionado.',
};

vi.mock('next-intl', () => ({
  useTranslations: (namespace?: string) => (key: string, values?: Record<string, unknown>) => {
    const path = `${namespace ? `${namespace}.` : ''}${key}`;
    const dict = mockLocale === 'es' ? esTranslations : translations;
    let text = dict[path] ?? path;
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
    expect(screen.getByText(/Dec 17, 2025 – Jan 15, 2026/)).toBeInTheDocument();
    expect(screen.getByText(/Nov 17, 2025 – Dec 16, 2025/)).toBeInTheDocument();
    expect(screen.getByText(/Jan 16, 2026 – Feb 14, 2026/)).toBeInTheDocument();
    expect(screen.getByText('Last 30 days')).toBeInTheDocument();
    expect(screen.getByText('Prior 30 days')).toBeInTheDocument();
    expect(screen.getByText('Next 30 days (projected)')).toBeInTheDocument();
    expect(screen.getByText('Growth rate')).toBeInTheDocument();
    expect(screen.getByText('+50.0%')).toBeInTheDocument();
    expect(container.querySelector('.grid-cols-2')).not.toBeNull();
  });

  it('formats the growth rate with the viewer locale', () => {
    mockLocale = 'es';
    render(<RevenueForecast />);

    expect(screen.getByText(/50,0\s*%/)).toBeInTheDocument();
    expect(screen.queryByText('+50.0%')).not.toBeInTheDocument();
    expect(screen.getByText('Últimos 30 días')).toBeInTheDocument();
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
