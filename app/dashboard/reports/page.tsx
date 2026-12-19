import { Suspense } from 'react';
import { getTranslations } from 'next-intl/server';

import { ForecastCardSkeleton } from '@/modules/core/ui/skeleton-components/charts';
import { ReportsAnalytics } from '@/modules/dashboard/components/reports-analytics';
import { RevenueForecast } from '@/modules/dashboard/components/revenue-forecast';
import { parseReportPeriod } from '@/modules/dashboard/reports-period';

interface Props {
  searchParams: Promise<{ period?: string }>;
}

export default async function ReportsPage({ searchParams }: Props) {
  const t = await getTranslations('Features.dashboard.reports');
  const { period } = await searchParams;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">{t('title')}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{t('description')}</p>
      </div>

      <ReportsAnalytics initialPeriod={parseReportPeriod(period)} />

      <Suspense fallback={<ForecastCardSkeleton />}>
        <RevenueForecast />
      </Suspense>
    </div>
  );
}
