import type { ReactElement } from 'react';

import { isValidElement } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { redirectMock } = vi.hoisted(() => ({
  redirectMock: vi.fn((url: string): never => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  }),
}));

vi.mock('next/navigation', () => ({
  redirect: redirectMock,
}));

vi.mock('next-intl/server', () => ({
  getTranslations: async () => (key: string) => key,
}));

vi.mock('@/modules/dashboard/components/reports-analytics', () => ({
  ReportsAnalytics: () => null,
}));

vi.mock('@/modules/dashboard/components/revenue-forecast', () => ({
  RevenueForecast: () => null,
}));

vi.mock('@/modules/core/ui/skeleton-components/charts', () => ({
  ForecastCardSkeleton: () => null,
}));

import ReportsPage from '@/app/dashboard/reports/page';

function findAnalyticsElement(node: unknown): ReactElement<{ initialPeriod: string }> | null {
  if (!isValidElement(node)) return null;
  const props = node.props as { initialPeriod?: string; children?: unknown };
  if (typeof props.initialPeriod === 'string') {
    return node as ReactElement<{ initialPeriod: string }>;
  }
  const children = Array.isArray(props.children) ? props.children : [props.children];
  for (const child of children) {
    const match = findAnalyticsElement(child);
    if (match) return match;
  }
  return null;
}

function findForecastElement(node: unknown): ReactElement<{ showRetry?: boolean }> | null {
  if (!isValidElement(node)) return null;
  const props = node.props as { showRetry?: boolean; children?: unknown };
  if (typeof props.showRetry === 'boolean') {
    return node as ReactElement<{ showRetry?: boolean }>;
  }
  const children = Array.isArray(props.children) ? props.children : [props.children];
  for (const child of children) {
    const match = findForecastElement(child);
    if (match) return match;
  }
  return null;
}

describe('ReportsPage period canonicalization', () => {
  beforeEach(() => {
    redirectMock.mockClear();
  });

  it('redirects invalid, empty, and explicit-default period params to the clean URL', async () => {
    for (const period of ['bogus', '', '30d']) {
      await expect(ReportsPage({ searchParams: Promise.resolve({ period }) })).rejects.toThrow(
        'NEXT_REDIRECT:/dashboard/reports'
      );
      expect(redirectMock).toHaveBeenLastCalledWith('/dashboard/reports');
    }
  });

  it('renders valid non-default periods and the clean default URL', async () => {
    await expect(
      ReportsPage({ searchParams: Promise.resolve({ period: '1w' }) })
    ).resolves.toBeTruthy();
    await expect(ReportsPage({ searchParams: Promise.resolve({}) })).resolves.toBeTruthy();
    expect(redirectMock).not.toHaveBeenCalled();
  });

  it('keys ReportsAnalytics by the resolved period so browser Back remounts with it', async () => {
    const weekElement = findAnalyticsElement(
      await ReportsPage({ searchParams: Promise.resolve({ period: '1w' }) })
    );
    const defaultElement = findAnalyticsElement(
      await ReportsPage({ searchParams: Promise.resolve({}) })
    );
    const halfYearElement = findAnalyticsElement(
      await ReportsPage({ searchParams: Promise.resolve({ period: '6m' }) })
    );

    expect(weekElement?.key).toBe('1w');
    expect(weekElement?.props.initialPeriod).toBe('1w');
    expect(defaultElement?.key).toBe('30d');
    expect(defaultElement?.props.initialPeriod).toBe('30d');
    expect(halfYearElement?.key).toBe('6m');
    expect(halfYearElement?.props.initialPeriod).toBe('6m');

    const defaultForecast = findForecastElement(
      await ReportsPage({ searchParams: Promise.resolve({}) })
    );
    const weekForecast = findForecastElement(
      await ReportsPage({ searchParams: Promise.resolve({ period: '1w' }) })
    );
    // Default 30d shares the reports query's retry; other periods need their own.
    expect(defaultForecast?.props.showRetry).toBe(false);
    expect(weekForecast?.props.showRetry).toBe(true);
  });
});
