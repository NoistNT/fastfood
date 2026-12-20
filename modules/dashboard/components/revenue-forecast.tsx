'use client';

import { useLocale, useTranslations } from 'next-intl';
import { ArrowDownRight, ArrowRight, ArrowUpRight } from 'lucide-react';

import { formatMoney } from '@/lib/money';
import { ForecastContentSkeleton } from '@/modules/core/ui/skeleton-components/charts';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/modules/core/ui/card';
import { useReportsForecast } from '@/modules/dashboard/reports-data';
import { ChartLoading } from '@/modules/dashboard/components/chart-primitives';
import { ReportRetryAlert } from '@/modules/dashboard/components/report-retry-alert';
import { formatReportDateRange, formatSignedPercent } from '@/modules/dashboard/report-format';

interface RevenueForecastProps {
  /** Hide the local retry when the shared reports query already owns one. */
  showRetry?: boolean;
}

export function RevenueForecast({ showRetry = true }: RevenueForecastProps) {
  const t = useTranslations('Features.dashboard.reports.forecast');
  const tReports = useTranslations('Features.dashboard.reports');
  const locale = useLocale();
  const { forecast, isPending, isFetching, error, retry } = useReportsForecast();

  if (isPending) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>{t('title')}</CardTitle>
          <CardDescription>{t('description')}</CardDescription>
        </CardHeader>
        <CardContent aria-busy="true">
          <ChartLoading label={tReports('loading')}>
            <ForecastContentSkeleton />
          </ChartLoading>
        </CardContent>
      </Card>
    );
  }

  if (error || !forecast) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>{t('title')}</CardTitle>
          <CardDescription>{t('description')}</CardDescription>
        </CardHeader>
        <CardContent>
          {showRetry ? (
            <ReportRetryAlert
              className="flex items-center justify-between gap-3 text-sm"
              message={t('loadFailed')}
              retryLabel={tReports('retry')}
              onRetry={retry}
              isFetching={isFetching}
            />
          ) : (
            <div
              role="alert"
              className="text-sm text-muted-foreground"
            >
              <p>{t('loadFailed')}</p>
            </div>
          )}
        </CardContent>
      </Card>
    );
  }

  const hasBaseline = forecast.growthRate !== null && forecast.projectedRevenue !== null;
  const growthLabel =
    forecast.growthRate === null
      ? tReports('summary.unavailable')
      : formatSignedPercent(forecast.growthRate, locale);
  const trendTone = !hasBaseline
    ? 'text-muted-foreground'
    : forecast.trend === 'up'
      ? 'text-success'
      : forecast.trend === 'down'
        ? 'text-destructive'
        : 'text-muted-foreground';

  const currentRange = formatReportDateRange(
    forecast.window.currentStart,
    forecast.window.currentEnd,
    locale
  );
  const previousRange = formatReportDateRange(
    forecast.window.previousStart,
    forecast.window.previousEnd,
    locale
  );
  const nextRange = formatReportDateRange(
    forecast.window.nextStart,
    forecast.window.nextEnd,
    locale
  );

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('title')}</CardTitle>
        <CardDescription>{t('description')}</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          <p className="text-xs text-muted-foreground">
            {t('basis', { currentRange, previousRange, nextRange })}
          </p>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <div className="space-y-1">
              <p className="font-mono text-2xl font-bold">
                {formatMoney(forecast.currentRevenue, { locale })}
              </p>
              <p className="text-xs text-muted-foreground">{t('current')}</p>
            </div>
            <div className="space-y-1">
              <p className="font-mono text-2xl font-bold">
                {formatMoney(forecast.previousRevenue, { locale })}
              </p>
              <p className="text-xs text-muted-foreground">{t('previous')}</p>
            </div>
            <div className="space-y-1">
              <p className="font-mono text-2xl font-bold">
                {forecast.projectedRevenue === null
                  ? tReports('summary.unavailable')
                  : formatMoney(forecast.projectedRevenue, { locale })}
              </p>
              <p className="text-xs text-muted-foreground">{t('projected')}</p>
            </div>
            <div className="space-y-1">
              <p className={`font-mono text-2xl font-bold ${trendTone}`}>{growthLabel}</p>
              <p className="text-xs text-muted-foreground">{t('growthRate')}</p>
            </div>
          </div>
          <div className={`flex items-center gap-1.5 text-sm ${trendTone}`}>
            {t('trend')}:
            {hasBaseline && forecast.trend === 'up' ? (
              <span className="inline-flex items-center gap-0.5 font-medium text-success">
                <ArrowUpRight
                  className="h-4 w-4"
                  aria-hidden="true"
                />
                {t('growing')}
              </span>
            ) : hasBaseline && forecast.trend === 'down' ? (
              <span className="inline-flex items-center gap-0.5 font-medium text-destructive">
                <ArrowDownRight
                  className="h-4 w-4"
                  aria-hidden="true"
                />
                {t('declining')}
              </span>
            ) : hasBaseline ? (
              <span className="inline-flex items-center gap-0.5 font-medium">
                <ArrowRight
                  className="h-4 w-4"
                  aria-hidden="true"
                />
                {t('stable')}
              </span>
            ) : (
              <span className="font-medium">{t('noBaseline')}</span>
            )}
          </div>
          {!hasBaseline && <p className="text-xs text-muted-foreground">{t('noBaselineHint')}</p>}
        </div>
      </CardContent>
    </Card>
  );
}
