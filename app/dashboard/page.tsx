import Link from 'next/link';
import { ClipboardList, Package, Users } from 'lucide-react';
import { getTranslations } from 'next-intl/server';

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/modules/core/ui/card';
import { getSession } from '@/lib/auth/session';
import { hasDeliveryRole, hasOperationalRole } from '@/lib/auth/roles';
import { getDashboardSummary } from '@/modules/dashboard/summary-queries';
import { OverviewCards } from '@/modules/dashboard/components/overview-cards';
import { RecentOrders } from '@/modules/dashboard/components/recent-orders';
import { DeliveryDashboard } from '@/modules/dashboard/components/delivery-dashboard';
import { findDriverOrders } from '@/modules/orders/queries';

export default async function DashboardOverview() {
  const session = await getSession();
  if (session && hasDeliveryRole(session.roles) && !hasOperationalRole(session.roles)) {
    const orders = await findDriverOrders();
    return <DeliveryDashboard orders={orders} />;
  }

  const [t, summary] = await Promise.all([
    getTranslations('Features.dashboard.overview'),
    getDashboardSummary(),
  ]);
  const isAdmin = session?.roles.some((role) => role.name === 'admin') ?? false;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">{t('title')}</h1>
        <p className="text-muted-foreground">{t('description')}</p>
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
          <CardContent className="space-y-3">
            <Link
              href="/dashboard/orders"
              className="flex items-center justify-between rounded-lg border p-4 transition-colors hover:bg-accent"
            >
              <div>
                <h3 className="font-medium">{t('quickActions.orders.title')}</h3>
                <p className="text-sm text-muted-foreground">
                  {t('quickActions.orders.description')}
                </p>
              </div>
              <ClipboardList
                className="h-6 w-6 text-primary"
                aria-hidden="true"
              />
            </Link>
            {isAdmin && (
              <Link
                href="/dashboard/customers"
                className="flex items-center justify-between rounded-lg border p-4 transition-colors hover:bg-accent"
              >
                <div>
                  <h3 className="font-medium">{t('quickActions.customers.title')}</h3>
                  <p className="text-sm text-muted-foreground">
                    {t('quickActions.customers.description')}
                  </p>
                </div>
                <Users
                  className="h-6 w-6 text-primary"
                  aria-hidden="true"
                />
              </Link>
            )}
            <Link
              href="/dashboard/products"
              className="flex items-center justify-between rounded-lg border p-4 transition-colors hover:bg-accent"
            >
              <div>
                <h3 className="font-medium">{t('quickActions.products.title')}</h3>
                <p className="text-sm text-muted-foreground">
                  {t('quickActions.products.description')}
                </p>
              </div>
              <Package
                className="h-6 w-6 text-primary"
                aria-hidden="true"
              />
            </Link>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
