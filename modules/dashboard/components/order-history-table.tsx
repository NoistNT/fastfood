'use client';

import type { DashboardOrderView } from '@/modules/orders/types';

import { useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { Eye } from 'lucide-react';

import { formatDateTime } from '@/lib/dates';
import { formatMoney } from '@/lib/money';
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
import { PaymentStatusBadge } from '@/modules/orders/components/payment-status-badge';
import { OrderSourceBadge, OrderTypeBadge } from '@/modules/orders/components/order-meta-badges';
import {
  OrderDetailsDialog,
  type OrderDetailsData,
  type OrderDetailsPatch,
} from '@/modules/orders/components/order-details-dialog';

interface OrderHistoryTableProps {
  orders: DashboardOrderView[];
}

function toDetailsOrder(view: DashboardOrderView): OrderDetailsData {
  const { order } = view;
  return {
    id: order.id,
    subtotal: order.subtotal,
    deliveryFee: order.deliveryFee,
    total: order.total,
    status: order.status,
    source: order.source,
    orderType: order.orderType,
    paymentMethod: order.paymentMethod,
    paymentStatus: order.paymentStatus,
    contactName: order.contactName,
    contactPhone: order.contactPhone,
    deliveryAddress: order.deliveryAddress,
    notes: order.notes,
    createdAt: order.createdAt,
    takenBy: order.takenBy,
    deliveredBy: order.deliveredBy ?? null,
  };
}

export function OrderHistoryTable({ orders }: OrderHistoryTableProps) {
  const t = useTranslations('Features.dashboard.orderHistory');
  const tRow = useTranslations('Features.dashboard.table.row');
  const locale = useLocale();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = selectedId
    ? (orders.find((view) => view.order.id === selectedId) ?? null)
    : null;
  const noopUpdate = (_id: string, _patch: OrderDetailsPatch) => {};

  const detailsDialog = selected && (
    <OrderDetailsDialog
      key={selected.order.id}
      open
      readOnly
      onOpenChange={(open) => {
        if (!open) setSelectedId(null);
      }}
      order={toDetailsOrder(selected)}
      items={selected.items}
      drivers={[]}
      statusHistory={selected.order.statusHistory}
      paymentHistory={selected.order.paymentHistory ?? []}
      onUpdated={noopUpdate}
    />
  );

  return (
    <div className="overflow-hidden rounded-xl border bg-card">
      <div className="hidden md:block">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t('columns.order')}</TableHead>
              <TableHead>{t('columns.customer')}</TableHead>
              <TableHead>{t('columns.status')}</TableHead>
              <TableHead>{t('columns.channel')}</TableHead>
              <TableHead>{t('columns.payment')}</TableHead>
              <TableHead>{t('columns.driver')}</TableHead>
              <TableHead className="text-right">{t('columns.total')}</TableHead>
              <TableHead className="w-12" />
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
                    {formatDateTime(order.createdAt, { locale, month: 'short' })}
                  </p>
                </TableCell>
                <TableCell>
                  <p className="font-medium">{order.contactName || t('unnamedCustomer')}</p>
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
                  <p className="font-mono text-sm font-semibold">{formatMoney(order.total)}</p>
                  {order.orderType === 'delivery' && (
                    <p className="font-mono text-xs text-muted-foreground">
                      {tRow('foodTotal')} {formatMoney(order.subtotal)}
                      {' · '}
                      {tRow('deliveryFee')}{' '}
                      {order.deliveryFee !== null
                        ? formatMoney(order.deliveryFee)
                        : tRow('deliveryFeePending')}
                    </p>
                  )}
                </TableCell>
                <TableCell className="text-right">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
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

      <ul className="divide-y md:hidden">
        {orders.map(({ order }) => (
          <li
            key={order.id}
            className="space-y-3 p-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="truncate font-medium">{order.contactName || t('unnamedCustomer')}</p>
                <p className="font-mono text-xs text-muted-foreground">
                  #{order.id.slice(0, 8).toUpperCase()} ·{' '}
                  {formatDateTime(order.createdAt, { locale, month: 'short' })}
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
                  <p className="font-mono">
                    {tRow('foodTotal')} {formatMoney(order.subtotal)}
                    {' · '}
                    {tRow('deliveryFee')}{' '}
                    {order.deliveryFee !== null
                      ? formatMoney(order.deliveryFee)
                      : tRow('deliveryFeePending')}
                  </p>
                )}
              </div>
              <div className="shrink-0 text-right">
                <p className="font-mono text-sm font-semibold">{formatMoney(order.total)}</p>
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
