'use client';

import type { ReportPeriod } from '@/modules/dashboard/reports-period';

import dynamic from 'next/dynamic';
import { useId, useState } from 'react';
import { usePathname } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { ArrowDownRight, ArrowUpRight } from 'lucide-react';

import { formatMoney } from '@/lib/money';
import { Button } from '@/modules/core/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/modules/core/ui/card';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/modules/core/ui/dropdown-menu';
import { Skeleton } from '@/modules/core/ui/skeleton';
import { ChartSkeleton } from '@/modules/core/ui/skeleton-components/charts';
import { useReportsData } from '@/modules/dashboard/reports-data';
import { DEFAULT_REPORT_PERIOD, REPORT_PERIODS } from '@/modules/dashboard/reports-period';

const RevenueChart = dynamic(
  () => import('@/modules/dashboard/components/revenue-chart').then((mod) => mod.RevenueChart),
  { ssr: false, loading: () => <ChartSkeleton /> }
);

const OrdersStatusChart = dynamic(
  () =>
    import('@/modules/dashboard/components/orders-status-chart').then(
      (mod) => mod.OrdersStatusChart
    ),
  { ssr: false, loading: () => <ChartSkeleton /> }
);

interface ReportsAnalyticsProps {
  initialPeriod: ReportPeriod;
}

export function ReportsAnalytics({ initialPeriod }: ReportsAnalyticsProps) {
  const t = useTranslations('Features.dashboard.reports');
  const locale = useLocale();
  const pathname = usePathname();
  const periodLabelId = useId();
  const periodValueId = useId();
  const [period, setPeriod] = useState<ReportPeriod>(initialPeriod);
  const { summary, revenueData, statusData, isPending, error, retry } = useReportsData(period);

  const changePeriod = (nextPeriod: ReportPeriod) => {
    setPeriod(nextPeriod);
    const params = new URLSearchParams(window.location.search);
    if (nextPeriod === DEFAULT_REPORT_PERIOD) {
      params.delete('period');
    } else {
      params.set('period', nextPeriod);
    }
    const query = params.toString();
    window.history.replaceState(null, '', `${pathname}${query ? `?${query}` : ''}`);
  };

  const change = summary?.revenueChange ?? null;
  const changeLabel =
    change === null
      ? t('summary.unavailable')
      : new Intl.NumberFormat(locale, {
          style: 'percent',
          minimumFractionDigits: 1,
          maximumFractionDigits: 1,
          signDisplay: 'exceptZero',
        }).format(change);
  const changeTone =
    change === null
      ? 'text-muted-foreground'
      : change > 0
        ? 'text-success'
        : change < 0
          ? 'text-destructive'
          : 'text-muted-foreground';
  const previousRevenue = summary?.previousRevenue;
  const baselineHint =
    previousRevenue === undefined || previousRevenue === null
      ? t('summary.noPriorPeriod')
      : previousRevenue === 0
        ? t('summary.noPriorRevenue')
        : t('summary.vsPrevious');

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader className="p-4 pb-3 sm:p-5 sm:pb-3">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1.5">
              <CardTitle>{t('summary.title')}</CardTitle>
              <CardDescription>{t('summary.description')}</CardDescription>
            </div>
            <div className="flex items-center gap-2">
              <span
                id={periodLabelId}
                className="text-xs font-medium uppercase tracking-wide text-muted-foreground"
              >
                {t('periodLabel')}
              </span>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="outline"
                    aria-labelledby={`${periodLabelId} ${periodValueId}`}
                  >
                    <span id={periodValueId}>{t(`revenueChart.periods.${period}`)}</span>
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  {REPORT_PERIODS.map((value) => (
                    <DropdownMenuItem
                      key={value}
                      onSelect={() => changePeriod(value)}
                      className={period === value ? 'bg-accent' : ''}
                    >
                      {t(`revenueChart.periods.${value}`)}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-4 pt-0 sm:p-5 sm:pt-0">
          <dl
            aria-live="polite"
            aria-atomic="true"
            className="grid gap-4 border-t pt-4 sm:grid-cols-3"
          >
            <div className="space-y-1">
              <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                {t('summary.revenue')}
              </dt>
              <dd className="font-mono text-2xl font-semibold">
                {isPending ? (
                  <Skeleton className="h-8 w-28" />
                ) : summary ? (
                  formatMoney(summary.totalRevenue)
                ) : (
                  t('summary.unavailable')
                )}
              </dd>
            </div>
            <div className="space-y-1">
              <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                {t('summary.orders')}
              </dt>
              <dd className="font-mono text-2xl font-semibold">
                {isPending ? (
                  <Skeleton className="h-8 w-16" />
                ) : summary ? (
                  summary.orderCount.toLocaleString(locale)
                ) : (
                  t('summary.unavailable')
                )}
              </dd>
            </div>
            <div className="space-y-1">
              <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                {t('summary.change')}
              </dt>
              <dd
                className={`flex items-center gap-1 font-mono text-2xl font-semibold ${changeTone}`}
              >
                {isPending ? (
                  <Skeleton className="h-8 w-24" />
                ) : (
                  <>
                    {changeLabel}
                    {change !== null &&
                      change !== 0 &&
                      (change > 0 ? (
                        <ArrowUpRight
                          className="size-4"
                          aria-hidden="true"
                        />
                      ) : (
                        <ArrowDownRight
                          className="size-4"
                          aria-hidden="true"
                        />
                      ))}
                  </>
                )}
              </dd>
              {!isPending && <p className="text-xs text-muted-foreground">{baselineHint}</p>}
            </div>
          </dl>
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-7">
        <Card className="lg:col-span-4">
          <CardHeader>
            <CardTitle>{t('revenueChart.title')}</CardTitle>
            <CardDescription>{t('revenueChart.description')}</CardDescription>
          </CardHeader>
          <CardContent className="px-4 sm:pl-2 sm:pr-6">
            <RevenueChart
              revenueData={revenueData}
              isPending={isPending}
              error={error}
              onRetry={retry}
            />
          </CardContent>
        </Card>

        <Card className="lg:col-span-3">
          <CardHeader>
            <CardTitle>{t('statusChart.title')}</CardTitle>
            <CardDescription>{t('statusChart.description')}</CardDescription>
          </CardHeader>
          <CardContent className="px-4 sm:px-6">
            <OrdersStatusChart
              statusData={statusData}
              isPending={isPending}
              error={error}
              onRetry={retry}
            />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
