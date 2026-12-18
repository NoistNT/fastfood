import Link from 'next/link';
import { ClipboardList, Package, Plus, Users } from 'lucide-react';
import { getTranslations } from 'next-intl/server';

import { Button } from '@/modules/core/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/modules/core/ui/card';
import { getSession } from '@/lib/auth/session';
import { hasAdminRole, isDeliveryOnlyRole } from '@/lib/auth/roles';
import { getDashboardSummary } from '@/modules/dashboard/summary-queries';
import { OverviewCards } from '@/modules/dashboard/components/overview-cards';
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
  const isAdmin = hasAdminRole(session?.roles);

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
        <Card className="lg:col-span-3">
          <CardHeader>
            <CardTitle>{t('recentOrders.title')}</CardTitle>
            <CardDescription>{t('recentOrders.description')}</CardDescription>
          </CardHeader>
          <CardContent>
            <RecentOrders orders={summary.recentOrders} />
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>{t('quickActions.title')}</CardTitle>
            <CardDescription>{t('quickActions.description')}</CardDescription>
          </CardHeader>
          <CardContent className="-mx-2 space-y-1">
            <Link
              href="/dashboard/orders"
              className="flex items-center gap-3 rounded-lg px-2 py-2.5 transition-colors hover:bg-accent"
            >
              <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <ClipboardList
                  className="size-4"
                  aria-hidden="true"
                />
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-medium">{t('quickActions.orders.title')}</span>
                <span className="block text-xs text-muted-foreground">
                  {t('quickActions.orders.description')}
                </span>
              </span>
            </Link>
            {isAdmin && (
              <Link
                href="/dashboard/customers"
                className="flex items-center gap-3 rounded-lg px-2 py-2.5 transition-colors hover:bg-accent"
              >
                <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <Users
                    className="size-4"
                    aria-hidden="true"
                  />
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-medium">
                    {t('quickActions.customers.title')}
                  </span>
                  <span className="block text-xs text-muted-foreground">
                    {t('quickActions.customers.description')}
                  </span>
                </span>
              </Link>
            )}
            <Link
              href="/dashboard/products"
              className="flex items-center gap-3 rounded-lg px-2 py-2.5 transition-colors hover:bg-accent"
            >
              <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <Package
                  className="size-4"
                  aria-hidden="true"
                />
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-medium">
                  {t('quickActions.products.title')}
                </span>
                <span className="block text-xs text-muted-foreground">
                  {t('quickActions.products.description')}
                </span>
              </span>
            </Link>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
