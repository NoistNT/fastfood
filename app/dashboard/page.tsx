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

      <OverviewLive
        initialSummary={summary}
        initialUpdatedAt={getNow().toISOString()}
      />
    </div>
  );
}
