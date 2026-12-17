import { Suspense, lazy } from 'react';
import Link from 'next/link';
import { ClipboardList, Package, Users } from 'lucide-react';
import { getTranslations } from 'next-intl/server';

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/modules/core/ui/card';
import { getSession } from '@/lib/auth/session';
import { DashboardCardSkeleton, TableSkeleton } from '@/modules/core/ui/skeleton-components';

// Lazy load heavy components
const OverviewCards = lazy(() =>
  import('@/modules/dashboard/components/overview-cards').then((mod) => ({
    default: mod.OverviewCards,
  }))
);
const RecentOrders = lazy(() =>
  import('@/modules/dashboard/components/recent-orders').then((mod) => ({
    default: mod.RecentOrders,
  }))
);

export default async function DashboardOverview() {
  const t = await getTranslations('Features.dashboard.overview');
  const session = await getSession();
  const isAdmin = session?.roles.some((role) => role.name === 'admin') ?? false;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">{t('title')}</h1>
        <p className="text-muted-foreground">{t('description')}</p>
      </div>

      <Suspense
        fallback={
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            {[...Array(4)].map((_, i) => (
              <DashboardCardSkeleton key={i} />
            ))}
          </div>
        }
      >
        <OverviewCards />
      </Suspense>

      <div className="grid gap-6 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <CardHeader>
            <CardTitle>{t('recentOrders.title')}</CardTitle>
            <CardDescription>{t('recentOrders.description')}</CardDescription>
          </CardHeader>
          <CardContent>
            <Suspense
              fallback={
                <TableSkeleton
                  rows={5}
                  columns={3}
                />
              }
            >
              <RecentOrders />
            </Suspense>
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
