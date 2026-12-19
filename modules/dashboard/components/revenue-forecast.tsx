'use client';

import { useLocale, useTranslations } from 'next-intl';
import { ArrowDownRight, ArrowRight, ArrowUpRight } from 'lucide-react';

import { shiftDateKey } from '@/lib/dates';
import { formatMoney } from '@/lib/money';
import { ForecastContentSkeleton } from '@/modules/core/ui/skeleton-components/charts';
import { Button } from '@/modules/core/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/modules/core/ui/card';
import { useReportsForecast } from '@/modules/dashboard/reports-data';
import { formatReportDateKey } from '@/modules/dashboard/reports-period';

export function RevenueForecast() {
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
          <div role="status">
            <span className="sr-only">{tReports('loading')}</span>
            <ForecastContentSkeleton />
          </div>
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
          <div
            role="alert"
            className="flex items-center justify-between gap-3 text-sm text-muted-foreground"
          >
            <p>{t('loadFailed')}</p>
            <Button
              variant="outline"
              size="sm"
              onClick={retry}
              disabled={isFetching}
              aria-busy={isFetching}
            >
              {tReports('retry')}
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  const hasBaseline = forecast.growthRate !== null && forecast.projectedRevenue !== null;
  const growthLabel =
    forecast.growthRate === null
      ? tReports('summary.unavailable')
      : new Intl.NumberFormat(locale, {
          style: 'percent',
          minimumFractionDigits: 1,
          maximumFractionDigits: 1,
          signDisplay: 'exceptZero',
        }).format(forecast.growthRate);
  const trendTone = !hasBaseline
    ? 'text-muted-foreground'
    : forecast.trend === 'up'
      ? 'text-success'
      : forecast.trend === 'down'
        ? 'text-destructive'
        : 'text-muted-foreground';

  const formatKey = (key: string) => formatReportDateKey(key, locale);
  const formatRange = (start: string, end: string) => `${formatKey(start)} – ${formatKey(end)}`;
  const previousEnd =
    shiftDateKey(forecast.window.currentStart, -1) ?? forecast.window.currentStart;
  const nextStart = shiftDateKey(forecast.window.currentEnd, 1) ?? forecast.window.currentEnd;
  const currentRange = formatRange(forecast.window.currentStart, forecast.window.currentEnd);
  const previousRange = formatRange(forecast.window.previousStart, previousEnd);
  const nextRange = formatRange(nextStart, forecast.window.nextEnd);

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
              <p className="font-mono text-2xl font-bold">{formatMoney(forecast.currentRevenue)}</p>
              <p className="text-xs text-muted-foreground">{t('current')}</p>
            </div>
            <div className="space-y-1">
              <p className="font-mono text-2xl font-bold">
                {formatMoney(forecast.previousRevenue)}
              </p>
              <p className="text-xs text-muted-foreground">{t('previous')}</p>
            </div>
            <div className="space-y-1">
              <p className="font-mono text-2xl font-bold">
                {forecast.projectedRevenue === null
                  ? tReports('summary.unavailable')
                  : formatMoney(forecast.projectedRevenue)}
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
