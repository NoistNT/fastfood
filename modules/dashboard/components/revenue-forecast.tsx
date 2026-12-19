'use client';

import { useTranslations } from 'next-intl';
import { ArrowDownRight, ArrowRight, ArrowUpRight } from 'lucide-react';

import { formatMoney } from '@/lib/money';
import { ForecastContentSkeleton } from '@/modules/core/ui/skeleton-components';
import { Button } from '@/modules/core/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/modules/core/ui/card';
import { useDashboardCharts } from '@/modules/core/hooks/use-dashboard-charts';

// Forecast stays fixed to the trailing two 30-day periods per GLOSSARY.md,
// independent of the chart period selector.
const FORECAST_PERIOD = '30d';

interface ForecastData {
  currentRevenue: number;
  previousRevenue: number;
  projectedRevenue: number | null;
  growthRate: number | null;
  trend: 'up' | 'down' | 'stable' | null;
}

export function RevenueForecast() {
  const t = useTranslations('Features.dashboard.reports.forecast');
  const tReports = useTranslations('Features.dashboard.reports');
  const { data, isPending, isError, refetch } = useDashboardCharts(FORECAST_PERIOD);
  const forecast = (data?.data as { forecast?: ForecastData } | undefined)?.forecast;

  if (isPending) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>{t('title')}</CardTitle>
          <CardDescription>{t('description')}</CardDescription>
        </CardHeader>
        <CardContent>
          <ForecastContentSkeleton />
        </CardContent>
      </Card>
    );
  }

  if (isError || !forecast) {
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
              onClick={() => void refetch()}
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
      ? '—'
      : `${forecast.growthRate >= 0 ? '+' : ''}${(forecast.growthRate * 100).toFixed(1)}%`;
  const trendTone = !hasBaseline
    ? 'text-muted-foreground'
    : forecast.trend === 'up'
      ? 'text-success'
      : forecast.trend === 'down'
        ? 'text-destructive'
        : 'text-muted-foreground';

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('title')}</CardTitle>
        <CardDescription>{t('description')}</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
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
                {forecast.projectedRevenue === null ? '—' : formatMoney(forecast.projectedRevenue)}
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
