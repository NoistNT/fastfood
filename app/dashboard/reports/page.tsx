import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';

import { ForecastCardSkeleton } from '@/modules/core/ui/skeleton-components/charts';
import { ReportsAnalytics } from '@/modules/dashboard/components/reports-analytics';
import { FORECAST_REPORT_PERIOD } from '@/modules/dashboard/reports-period';
import { RevenueForecast } from '@/modules/dashboard/components/revenue-forecast';
import {
  isCanonicalReportPeriodParam,
  parseReportPeriod,
} from '@/modules/dashboard/reports-period';

interface Props {
  searchParams: Promise<{ period?: string }>;
}

export default async function ReportsPage({ searchParams }: Props) {
  const { period } = await searchParams;
  if (!isCanonicalReportPeriodParam(period)) redirect('/dashboard/reports');

  const t = await getTranslations('Features.dashboard.reports');
  const initialPeriod = parseReportPeriod(period);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">{t('title')}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{t('description')}</p>
      </div>

      <ReportsAnalytics
        key={initialPeriod}
        initialPeriod={initialPeriod}
      />

      <Suspense fallback={<ForecastCardSkeleton />}>
        <RevenueForecast showRetry={initialPeriod !== FORECAST_REPORT_PERIOD} />
      </Suspense>
    </div>
  );
}
