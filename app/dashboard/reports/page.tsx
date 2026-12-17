import { Suspense } from 'react';
import { getTranslations } from 'next-intl/server';

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/modules/core/ui/card';
import { ChartSkeleton, ForecastCardSkeleton } from '@/modules/core/ui/skeleton-components';
import { RevenueChart } from '@/modules/dashboard/components/revenue-chart';
import { OrdersStatusChart } from '@/modules/dashboard/components/orders-status-chart';
import { RevenueForecast } from '@/modules/dashboard/components/revenue-forecast';

export default async function ReportsPage() {
  const t = await getTranslations('Features.dashboard.reports');

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">{t('title')}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{t('description')}</p>
      </div>

      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-7">
        <Card className="col-span-4">
          <CardHeader>
            <CardTitle>{t('revenueChart.title')}</CardTitle>
            <CardDescription>{t('revenueChart.description')}</CardDescription>
          </CardHeader>
          <CardContent className="pl-2">
            <Suspense fallback={<ChartSkeleton />}>
              <RevenueChart />
            </Suspense>
          </CardContent>
        </Card>

        <Card className="col-span-3">
          <CardHeader>
            <CardTitle>{t('statusChart.title')}</CardTitle>
            <CardDescription>{t('statusChart.description')}</CardDescription>
          </CardHeader>
          <CardContent>
            <Suspense fallback={<ChartSkeleton />}>
              <OrdersStatusChart />
            </Suspense>
          </CardContent>
        </Card>
      </div>

      <Suspense fallback={<ForecastCardSkeleton />}>
        <RevenueForecast />
      </Suspense>
    </div>
  );
}
