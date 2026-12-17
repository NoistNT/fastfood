import { Suspense } from 'react';
import { getTranslations } from 'next-intl/server';

import { Card, CardContent, CardHeader } from '@/modules/core/ui/card';
import { Skeleton } from '@/modules/core/ui/skeleton';
import { InventoryTable } from '@/modules/dashboard/components/inventory-table';
import { InventoryStats } from '@/modules/dashboard/components/inventory-stats';
import { LowStockAlerts } from '@/modules/dashboard/components/low-stock-alerts';
import { getInventoryStats, getLowStockAlerts } from '@/modules/dashboard/inventory-queries';

export default async function InventoryPage() {
  const t = await getTranslations('Features.dashboard.inventory');
  const [stats, alerts] = await Promise.all([getInventoryStats(), getLowStockAlerts()]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">{t('title')}</h1>
        <p className="text-muted-foreground">{t('description')}</p>
      </div>

      <InventoryStats stats={stats} />

      <LowStockAlerts alerts={alerts} />

      <Suspense fallback={<InventoryTableSkeleton />}>
        <InventoryTable />
      </Suspense>
    </div>
  );
}

function InventoryTableSkeleton() {
  return (
    <Card>
      <CardHeader>
        <div className="space-y-2">
          <Skeleton className="h-6 w-40" />
          <Skeleton className="h-4 w-64" />
        </div>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <Skeleton className="h-9 w-full sm:w-64" />
            <div className="flex gap-2">
              <Skeleton className="h-9 w-28" />
              <Skeleton className="h-9 w-28" />
            </div>
          </div>
          {Array.from({ length: 5 }).map((_, i) => (
            <div
              key={i}
              className="flex items-center justify-between gap-4"
            >
              <div className="space-y-2">
                <Skeleton className="h-4 w-32" />
                <Skeleton className="h-3 w-24" />
              </div>
              <div className="flex items-center gap-4">
                <Skeleton className="h-6 w-16" />
                <Skeleton className="h-8 w-20" />
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
