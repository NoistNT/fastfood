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
});
