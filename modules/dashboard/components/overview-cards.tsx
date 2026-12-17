import type { DashboardSummary } from '@/modules/dashboard/summary-queries';

import { useTranslations } from 'next-intl';
import { ClipboardList, Clock, PackageCheck, UtensilsCrossed } from 'lucide-react';

import { Card, CardContent, CardHeader, CardTitle } from '@/modules/core/ui/card';

interface OverviewCardsProps {
  summary: DashboardSummary;
}

export function OverviewCards({ summary }: OverviewCardsProps) {
  const t = useTranslations('Features.dashboard.overview.cards');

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
