'use client';

import { useTranslations } from 'next-intl';
import { ClipboardList, Clock, PackageCheck, UtensilsCrossed } from 'lucide-react';

import { Card, CardContent, CardHeader, CardTitle } from '@/modules/core/ui/card';
import { DashboardCardSkeleton } from '@/modules/core/ui/skeleton-components';
import { useDashboardSummary } from '@/modules/core/hooks/use-api-cache';

interface SummaryData {
  ordersToday: number;
  pending: number;
  preparing: number;
  ready: number;
}

export function OverviewCards() {
  const t = useTranslations('Features.dashboard.overview.cards');
  const { data, isPending, isError } = useDashboardSummary();
  const summary = (data?.data ?? null) as SummaryData | null;

  if (isPending) {
    return (
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {[...Array(4)].map((_, i) => (
          <DashboardCardSkeleton key={i} />
        ))}
      </div>
    );
  }

  if (isError || !summary)
    return <div className="text-sm text-muted-foreground">{t('loadFailed')}</div>;

  return (
    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">{t('ordersToday')}</CardTitle>
          <ClipboardList
            className="h-4 w-4 text-muted-foreground"
            aria-hidden="true"
          />
        </CardHeader>
        <CardContent>
          <div className="font-mono text-2xl font-bold">{summary.ordersToday}</div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">{t('pending')}</CardTitle>
          <Clock
            className="h-4 w-4 text-warning"
            aria-hidden="true"
          />
        </CardHeader>
        <CardContent>
          <div className="font-mono text-2xl font-bold">{summary.pending}</div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">{t('preparing')}</CardTitle>
          <UtensilsCrossed
            className="h-4 w-4 text-info"
            aria-hidden="true"
          />
        </CardHeader>
        <CardContent>
          <div className="font-mono text-2xl font-bold">{summary.preparing}</div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">{t('ready')}</CardTitle>
          <PackageCheck
            className="h-4 w-4 text-success"
            aria-hidden="true"
          />
        </CardHeader>
        <CardContent>
          <div className="font-mono text-2xl font-bold">{summary.ready}</div>
        </CardContent>
      </Card>
    </div>
  );
}
