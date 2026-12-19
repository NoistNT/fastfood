import Link from 'next/link';
import { Plus } from 'lucide-react';
import { getTranslations } from 'next-intl/server';

import { Button } from '@/modules/core/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/modules/core/ui/card';
import { getSession } from '@/lib/auth/session';
import { isDeliveryOnlyRole } from '@/lib/auth/roles';
import { getDashboardSummary } from '@/modules/dashboard/summary-queries';
import { OverviewCards } from '@/modules/dashboard/components/overview-cards';
import { ActiveQueue } from '@/modules/dashboard/components/active-queue';
import { NeedsAttention } from '@/modules/dashboard/components/needs-attention';
import { RecentOrders } from '@/modules/dashboard/components/recent-orders';
import { DeliveryDashboard } from '@/modules/dashboard/components/delivery-dashboard';
import { findDriverOrders } from '@/modules/orders/queries';

export default async function DashboardOverview() {
  const session = await getSession();
  if (session && isDeliveryOnlyRole(session.roles)) {
    const orders = await findDriverOrders();
    return <DeliveryDashboard orders={orders} />;
  }

  const [t, tOrders, summary] = await Promise.all([
    getTranslations('Features.dashboard.overview'),
    getTranslations('Features.dashboard.orders'),
    getDashboardSummary(),
  ]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">{t('title')}</h1>
          <p className="text-muted-foreground">{t('description')}</p>
        </div>
        <Button asChild>
          <Link href="/dashboard/orders/new">
            <Plus
              className="size-4"
              aria-hidden="true"
            />
            {tOrders('newOrder')}
          </Link>
        </Button>
      </div>

      <OverviewCards summary={summary} />

      <div className="grid gap-6 lg:grid-cols-5">
        <div className="space-y-6 lg:col-span-3">
          <ActiveQueue orders={summary.activeQueue} />
          <Card>
            <CardHeader>
              <CardTitle>{t('recentOrders.title')}</CardTitle>
              <CardDescription>{t('recentOrders.description')}</CardDescription>
            </CardHeader>
            <CardContent>
              <RecentOrders orders={summary.recentOrders} />
            </CardContent>
          </Card>
        </div>
        <div className="lg:col-span-2">
          <NeedsAttention attention={summary.needsAttention} />
        </div>
      </div>
    </div>
  );
}
