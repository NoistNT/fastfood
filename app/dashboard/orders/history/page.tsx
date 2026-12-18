import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { Search } from 'lucide-react';

import { formatMoney } from '@/lib/money';
import { requireAdmin } from '@/lib/auth/guards';
import { Button } from '@/modules/core/ui/button';
import { Input } from '@/modules/core/ui/input';
import { OrderHistoryTable } from '@/modules/dashboard/components/order-history-table';
import { findOrderHistory, parseOrderHistoryParams } from '@/modules/orders/history';
import { ORDER_SOURCE, ORDER_STATUS, PAYMENT_STATUS } from '@/modules/orders/types';

interface Props {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function OrderHistoryPage({ searchParams }: Props) {
  const guard = await requireAdmin();
  if (!guard.ok) {
    redirect(guard.reason === 'unauthorized' ? '/login' : '/forbidden');
  }

  const rawParams = await searchParams;
  const filters = parseOrderHistoryParams(rawParams);
  const [result, t, tRow] = await Promise.all([
    findOrderHistory(filters),
    getTranslations('Features.dashboard.orderHistory'),
    getTranslations('Features.dashboard.table.row'),
  ]);

  const selectClass =
    'h-9 rounded-md border border-input bg-background px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50';

  const pageHref = (page: number) => {
    const params = new URLSearchParams();
    if (filters.q) params.set('q', filters.q);
    if (filters.status) params.set('status', filters.status);
    if (filters.source) params.set('source', filters.source);
    if (filters.paymentStatus) params.set('paymentStatus', filters.paymentStatus);
    if (filters.driverId) params.set('driverId', filters.driverId);
    if (filters.from) params.set('from', filters.from);
    if (filters.to) params.set('to', filters.to);
    if (page > 1) params.set('page', String(page));
    const query = params.toString();
    return query ? `/dashboard/orders/history?${query}` : '/dashboard/orders/history';
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{t('title')}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{t('description')}</p>
      </div>

      <form
        method="get"
        action="/dashboard/orders/history"
        className="space-y-3 rounded-xl border bg-card p-3"
      >
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-56 flex-1">
            <Search
              className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              type="search"
              name="q"
              defaultValue={filters.q}
              placeholder={t('searchPlaceholder')}
              aria-label={t('searchPlaceholder')}
              className="pl-8"
            />
          </div>
          <select
            name="status"
            defaultValue={filters.status ?? ''}
            aria-label={t('statusFilter')}
            className={selectClass}
          >
            <option value="">{t('allStatuses')}</option>
            {Object.values(ORDER_STATUS).map((status) => (
              <option
                key={status}
                value={status}
              >
                {tRow(`status.${status}`)}
              </option>
            ))}
          </select>
          <select
            name="source"
            defaultValue={filters.source ?? ''}
            aria-label={t('sourceFilter')}
            className={selectClass}
          >
            <option value="">{t('allSources')}</option>
            {Object.values(ORDER_SOURCE).map((source) => (
              <option
                key={source}
                value={source}
              >
                {tRow(`source.${source}`)}
              </option>
            ))}
          </select>
          <select
            name="paymentStatus"
            defaultValue={filters.paymentStatus ?? ''}
            aria-label={t('paymentFilter')}
            className={selectClass}
          >
            <option value="">{t('allPayments')}</option>
            {Object.values(PAYMENT_STATUS).map((status) => (
              <option
                key={status}
                value={status}
              >
                {tRow(`paymentStatus.${status}`)}
              </option>
            ))}
          </select>
          <select
            name="driverId"
            defaultValue={filters.driverId ?? ''}
            aria-label={t('driverFilter')}
            className={selectClass}
          >
            <option value="">{t('allDrivers')}</option>
            {result.drivers.map((driver) => (
              <option
                key={driver.id}
                value={driver.id}
              >
                {driver.name}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-end gap-2">
          <label className="flex flex-col gap-1 text-xs text-muted-foreground">
            <span>{t('from')}</span>
            <Input
              type="date"
              name="from"
              defaultValue={filters.from ?? ''}
            />
          </label>
          <label className="flex flex-col gap-1 text-xs text-muted-foreground">
            <span>{t('to')}</span>
            <Input
              type="date"
              name="to"
              defaultValue={filters.to ?? ''}
            />
          </label>
          <Button
            type="submit"
            size="sm"
          >
            {t('apply')}
          </Button>
          <Button
            asChild
            variant="ghost"
            size="sm"
          >
            <Link href="/dashboard/orders/history">{t('clear')}</Link>
          </Button>
        </div>
      </form>

      <section className="rounded-xl border bg-card p-4">
        <div className="mb-3">
          <h2 className="text-sm font-semibold">{t('payoutTitle')}</h2>
          <p className="text-xs text-muted-foreground">{t('payoutDescription')}</p>
        </div>
        {result.driverTotals.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t('payoutEmpty')}</p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {result.driverTotals.map((driver) => (
              <div
                key={driver.driverId}
                className="rounded-lg border bg-muted/20 p-3"
              >
                <p className="text-sm font-medium">{driver.driverName}</p>
                <div className="mt-2 flex items-end justify-between gap-3">
                  <p className="text-xs text-muted-foreground">
                    {t('payoutCompleted')}:{' '}
                    <span className="font-mono font-medium text-foreground">
                      {driver.completedCount}
                    </span>
                  </p>
                  <p className="font-mono text-sm font-semibold">
                    {formatMoney(driver.totalEarned)}
                  </p>
                </div>
                <p className="mt-0.5 text-right text-[10px] uppercase tracking-wide text-muted-foreground">
                  {t('payoutEarned')}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>

      {result.orders.length === 0 ? (
        <div className="rounded-xl border border-dashed bg-card/50 px-6 py-16 text-center text-sm text-muted-foreground">
          {t('empty')}
        </div>
      ) : (
        <OrderHistoryTable orders={result.orders} />
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-muted-foreground">
          {t('pageInfo', {
            page: result.page,
            totalPages: result.totalPages,
            total: result.total,
          })}
        </p>
        {result.totalPages > 1 && (
          <div className="flex items-center gap-2">
            {result.page > 1 ? (
              <Button
                asChild
                variant="outline"
                size="sm"
              >
                <Link href={pageHref(result.page - 1)}>{t('previous')}</Link>
              </Button>
            ) : (
              <Button
                variant="outline"
                size="sm"
                disabled
              >
                {t('previous')}
              </Button>
            )}
            {result.page < result.totalPages ? (
              <Button
                asChild
                variant="outline"
                size="sm"
              >
                <Link href={pageHref(result.page + 1)}>{t('next')}</Link>
              </Button>
            ) : (
              <Button
                variant="outline"
                size="sm"
                disabled
              >
                {t('next')}
              </Button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
