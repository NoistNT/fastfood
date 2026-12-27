import { notFound } from 'next/navigation';
import { z } from 'zod';
import Link from 'next/link';
import { getLocale, getTranslations } from 'next-intl/server';

import { formatDate, toBusinessDateKey } from '@/lib/dates';
import { formatMoney } from '@/lib/money';
import { Badge } from '@/modules/core/ui/badge';
import { formatCustomerName } from '@/modules/customers/name';
import { OrderStatusBadge } from '@/modules/orders/components/order-status-badge';
import { isValidStatus } from '@/modules/orders/helpers';
import { CustomerEditButton } from '@/modules/dashboard/components/customer-edit-button';
import {
  getCustomerById,
  getCustomerOrderCount,
  getRecentCustomerOrders,
} from '@/modules/customers/queries';

interface Props {
  params: Promise<{ id: string }>;
}

export default async function CustomerDetailPage({ params }: Props) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const t = await getTranslations('CustomerDetail');
  const locale = await getLocale();

  const [customer, recentOrders, orderCount] = await Promise.all([
    getCustomerById(id),
    getRecentCustomerOrders(id),
    getCustomerOrderCount(id),
  ]);
  if (!customer) notFound();

  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">
          {formatCustomerName(customer.name)}
        </h1>
        <p className="text-sm text-muted-foreground">{t('description')}</p>
      </header>

      <div className="grid gap-4 md:grid-cols-2">
        <section className="rounded-lg border bg-card p-6">
          <div className="mb-4 flex items-center justify-between gap-2">
            <h2 className="text-base font-semibold">{t('contact')}</h2>
            <CustomerEditButton customer={customer} />
          </div>
          <dl className="space-y-3">
            <div>
              <dt className="text-sm font-medium text-muted-foreground">{t('phone')}</dt>
              <dd
                className={
                  customer.phoneNumber
                    ? 'font-mono text-sm font-medium'
                    : 'text-sm font-medium text-muted-foreground'
                }
              >
                {customer.phoneNumber ?? t('notProvided')}
              </dd>
            </div>
          </dl>
          <div className="mt-4 space-y-2">
            <h3 className="text-sm font-medium text-muted-foreground">{t('savedAddresses')}</h3>
            {customer.addresses.length === 0 ? (
              <p className="text-sm text-muted-foreground">{t('noSavedAddresses')}</p>
            ) : (
              <ul className="space-y-2">
                {customer.addresses.map((address) => (
                  <li
                    key={address.id}
                    className="rounded-lg border p-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="min-w-0 break-words text-sm font-medium">{address.address}</p>
                      {address.isDefault && <Badge variant="secondary">{t('usual')}</Badge>}
                    </div>
                    {address.directions && (
                      <p className="mt-1 break-words text-sm text-muted-foreground">
                        <span className="font-medium">{t('directions')}:</span> {address.directions}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>

        <section className="rounded-lg border bg-card p-6">
          <div className="mb-4 flex items-center justify-between gap-2">
            <h2 className="text-base font-semibold">{t('recentOrders')}</h2>
            <Badge
              variant="secondary"
              aria-label={t('totalOrders', { count: orderCount })}
            >
              {orderCount}
            </Badge>
          </div>
          {recentOrders.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t('noRecentOrders')}</p>
          ) : (
            <>
              <ul className="space-y-2">
                {recentOrders.map((order) => (
                  <li
                    key={order.id}
                    className="flex items-center justify-between gap-3 rounded-lg bg-muted/40 px-3 py-2 text-sm"
                  >
                    <div className="min-w-0 flex-1">
                      <Link
                        href={`/dashboard/orders?date=${toBusinessDateKey(new Date(order.createdAt))}`}
                        className="inline-flex min-h-11 items-center font-mono text-xs font-medium underline-offset-4 hover:underline"
                      >
                        #{order.id.slice(0, 8).toUpperCase()}
                      </Link>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5">
                        {isValidStatus(order.status) && <OrderStatusBadge status={order.status} />}
                        <span className="text-xs tabular-nums text-muted-foreground">
                          {formatDate(new Date(order.createdAt), { locale, month: 'short' })}
                        </span>
                      </div>
                    </div>
                    <span className="shrink-0 text-right font-mono text-sm font-medium tabular-nums">
                      {formatMoney(order.total, { locale })}
                    </span>
                  </li>
                ))}
              </ul>
              <Link
                href="/dashboard/orders/history"
                className="mt-3 inline-flex min-h-11 items-center text-sm font-medium text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
              >
                {t('viewOrderHistory')}
              </Link>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
