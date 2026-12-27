'use client';

import type { DashboardOrderView } from '@/modules/orders/types';

import { useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { Eye } from 'lucide-react';

import { formatDateTime } from '@/lib/dates';
import { formatMoney } from '@/lib/money';
import { formatCustomerName } from '@/modules/customers/name';
import { Button } from '@/modules/core/ui/button';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/modules/core/ui/table';
import { OrderStatusBadge } from '@/modules/orders/components/order-status-badge';
import { formatOrderAge, getDeliveryFeeBreakdown, isOrderAgeStale } from '@/modules/orders/helpers';
import { PaymentStatusBadge } from '@/modules/orders/components/payment-status-badge';
import { OrderSourceBadge, OrderTypeBadge } from '@/modules/orders/components/order-meta-badges';
import { OrderDetailsDialog } from '@/modules/orders/components/order-details-dialog';

interface OrderHistoryTableProps {
  orders: DashboardOrderView[];
  now?: string;
}

export function OrderHistoryTable({ orders, now }: OrderHistoryTableProps) {
  const t = useTranslations('Features.dashboard.orderHistory');
  const tOrders = useTranslations('Features.dashboard.orders');
  const tRow = useTranslations('Features.dashboard.table.row');
  const locale = useLocale();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = selectedId
    ? (orders.find((view) => view.order.id === selectedId) ?? null)
    : null;

  const deliveryFeeDetail = (order: DashboardOrderView['order']) => {
    const feeBreakdown = getDeliveryFeeBreakdown(order);
    if (!feeBreakdown.showDelivery) return null;
    return (
      <>
        {' · '}
        {tRow('deliveryFee')}{' '}
        {order.deliveryFee !== null ? (
          <span className="font-mono">{formatMoney(order.deliveryFee, { locale })}</span>
        ) : feeBreakdown.deliveryFeePending ? (
          tRow('deliveryFeePending')
        ) : (
          '—'
        )}
      </>
    );
  };

  const ageNow = now ? new Date(now).getTime() : undefined;
  const ageLabel =
    selected && ageNow !== undefined
      ? formatOrderAge(selected.order.createdAt, ageNow, tOrders)
      : undefined;
  const ageStale =
    selected && ageNow !== undefined ? isOrderAgeStale(selected.order.createdAt, ageNow) : false;

  const detailsDialog = selected && (
    <OrderDetailsDialog
      key={selected.order.id}
      open
      mode="readOnly"
      view={selected}
      ageLabel={ageLabel}
      ageStale={ageStale}
      onOpenChange={(open) => {
        if (!open) setSelectedId(null);
      }}
    />
  );

  return (
    <div className="overflow-hidden rounded-xl border bg-card">
      <div className="hidden xl:block">
        <Table>
          {/* Card rows below xl keep every column/action reachable on tablets and phones. */}
          <TableHeader>
            <TableRow>
              <TableHead>{t('columns.order')}</TableHead>
              <TableHead>{t('columns.customer')}</TableHead>
              <TableHead>{t('columns.status')}</TableHead>
              <TableHead>{t('columns.channel')}</TableHead>
              <TableHead>{t('columns.payment')}</TableHead>
              <TableHead>{t('columns.driver')}</TableHead>
              <TableHead className="text-right">{t('columns.total')}</TableHead>
              <TableHead className="w-12 text-right">
                <span className="sr-only">{t('columns.actions')}</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {orders.map(({ order }) => (
              <TableRow key={order.id}>
                <TableCell>
                  <p className="font-mono text-xs font-medium">
                    #{order.id.slice(0, 8).toUpperCase()}
                  </p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    <time
                      dateTime={new Date(order.createdAt).toISOString()}
                      className="font-mono"
                    >
                      {formatDateTime(order.createdAt, { locale, month: 'short' })}
                    </time>
                  </p>
                </TableCell>
                <TableCell>
                  <p
                    className="font-medium"
                    title={order.contactName ? formatCustomerName(order.contactName) : undefined}
                  >
                    {order.contactName
                      ? formatCustomerName(order.contactName)
                      : t('unnamedCustomer')}
                  </p>
                  {order.contactPhone && (
                    <p className="font-mono text-xs text-muted-foreground">{order.contactPhone}</p>
                  )}
                </TableCell>
                <TableCell>
                  <OrderStatusBadge status={order.status} />
                </TableCell>
                <TableCell>
                  <div className="flex flex-wrap gap-1">
                    <OrderSourceBadge source={order.source} />
                    <OrderTypeBadge orderType={order.orderType} />
                  </div>
                </TableCell>
                <TableCell>
                  <PaymentStatusBadge
                    status={order.paymentStatus}
                    method={order.paymentMethod}
                  />
                </TableCell>
                <TableCell>
                  {order.orderType === 'delivery' ? (
                    order.deliveredBy ? (
                      <span className="text-sm">{order.deliveredBy.name}</span>
                    ) : (
                      <span className="text-sm text-muted-foreground">{t('unassigned')}</span>
                    )
                  ) : (
                    <span className="text-sm text-muted-foreground">—</span>
                  )}
                </TableCell>
                <TableCell className="text-right">
                  <p className="font-mono text-sm font-semibold">
                    {formatMoney(order.total, { locale })}
                  </p>
                  {order.orderType === 'delivery' && (
                    <p className="text-xs text-muted-foreground">
                      {tRow('foodTotal')}{' '}
                      <span className="font-mono">{formatMoney(order.subtotal, { locale })}</span>
                      {deliveryFeeDetail(order)}
                    </p>
                  )}
                </TableCell>
                <TableCell className="text-right">
                  <Button
                    type="button"
                    variant="outline"
                    size="icon-sm"
                    onClick={() => setSelectedId(order.id)}
                    aria-label={`${tRow('viewDetails')} #${order.id.slice(0, 8).toUpperCase()}`}
                  >
                    <Eye
                      className="size-3.5"
                      aria-hidden="true"
                    />
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <ul className="divide-y xl:hidden">
        {orders.map(({ order }) => (
          <li
            key={order.id}
            className="space-y-3 p-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p
                  className="truncate font-medium"
                  title={order.contactName ? formatCustomerName(order.contactName) : undefined}
                >
                  {order.contactName ? formatCustomerName(order.contactName) : t('unnamedCustomer')}
                </p>
                <p className="font-mono text-xs text-muted-foreground">
                  #{order.id.slice(0, 8).toUpperCase()} ·{' '}
                  <time dateTime={new Date(order.createdAt).toISOString()}>
                    {formatDateTime(order.createdAt, { locale, month: 'short' })}
                  </time>
                </p>
              </div>
              <OrderStatusBadge status={order.status} />
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <OrderSourceBadge source={order.source} />
              <OrderTypeBadge orderType={order.orderType} />
              <PaymentStatusBadge
                status={order.paymentStatus}
                method={order.paymentMethod}
              />
            </div>
            <div className="flex items-end justify-between gap-3">
              <div className="min-w-0 text-xs text-muted-foreground">
                {order.orderType === 'delivery' && (
                  <p>
                    {t('columns.driver')}: {order.deliveredBy?.name ?? t('unassigned')}
                  </p>
                )}
                {order.orderType === 'delivery' && (
                  <p>
                    {tRow('foodTotal')}{' '}
                    <span className="font-mono">{formatMoney(order.subtotal, { locale })}</span>
                    {deliveryFeeDetail(order)}
                  </p>
                )}
              </div>
              <div className="shrink-0 text-right">
                <p className="font-mono text-sm font-semibold">
                  {formatMoney(order.total, { locale })}
                </p>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="mt-1.5"
                  onClick={() => setSelectedId(order.id)}
                  aria-label={`${tRow('viewDetails')} #${order.id.slice(0, 8).toUpperCase()}`}
                >
                  <Eye
                    className="size-3.5"
                    aria-hidden="true"
                  />
                  {tRow('viewDetails')}
                </Button>
              </div>
            </div>
          </li>
        ))}
      </ul>

      {detailsDialog}
    </div>
  );
}
