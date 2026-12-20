import Link from 'next/link';
import { Plus } from 'lucide-react';
import { getTranslations } from 'next-intl/server';

import { Button } from '@/modules/core/ui/button';
import { getSession } from '@/lib/auth/session';
import { isDeliveryOnlyRole } from '@/lib/auth/roles';
import { getNow } from '@/lib/clock';
import { getDashboardSummary } from '@/modules/dashboard/summary-queries';
import { OverviewLive } from '@/modules/dashboard/components/overview-live';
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
    <div className="space-y-4 sm:space-y-6">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-3">
        <h1 className="col-start-1 row-start-1 min-w-0 text-3xl font-bold tracking-tight">
          {t('title')}
        </h1>
        <Button
          asChild
          className="col-start-2 row-start-1 self-start sm:row-span-2 sm:self-end"
        >
          <Link href="/dashboard/orders/new">
            <Plus
              className="size-4"
              aria-hidden="true"
            />
            {tOrders('newOrder')}
          </Link>
        </Button>
        <p className="col-span-2 col-start-1 row-start-2 min-w-0 text-muted-foreground sm:col-span-1">
          {t('description')}
        </p>
      </div>

      <OverviewLive
        initialSummary={summary}
        initialUpdatedAt={getNow().toISOString()}
      />
    </div>
  );
}
