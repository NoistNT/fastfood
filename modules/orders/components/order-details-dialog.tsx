'use client';

import { useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { Loader2 } from 'lucide-react';

import { toast } from '@/modules/core/hooks/use-toast';
import { formatDateTime } from '@/lib/dates';
import { formatMoney } from '@/lib/money';
import { Button } from '@/modules/core/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/modules/core/ui/dialog';
import { updatePaymentStatus, updateStatus } from '@/modules/orders/actions/actions';
import { OrderStatusBadge } from '@/modules/orders/components/order-status-badge';
import { PaymentStatusBadge } from '@/modules/orders/components/payment-status-badge';
import { OrderSourceBadge, OrderTypeBadge } from '@/modules/orders/components/order-meta-badges';
import { NEXT_STATUS, canCancel } from '@/modules/orders/helpers';
import {
  ORDER_STATUS,
  PAYMENT_STATUS,
  type OrderProductView,
  type OrderSource,
  type OrderStatus,
  type OrderStatusHistory,
  type OrderType,
  type PaymentMethod,
  type PaymentStatus,
} from '@/modules/orders/types';

export interface OrderDetailsData {
  id: string;
  total: string;
  status: OrderStatus;
  source: OrderSource;
  orderType: OrderType;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  contactName: string;
  contactPhone: string;
  deliveryAddress: string;
  notes: string;
  createdAt: Date;
  takenBy: { id: string; name: string } | null;
}

interface Props {
  order: OrderDetailsData;
  items: OrderProductView[];
  statusHistory: Pick<OrderStatusHistory, 'status' | 'createdAt'>[];
  onUpdated: (
    id: string,
    patch: Partial<Pick<OrderDetailsData, 'status' | 'paymentStatus'>>
  ) => void;
  children?: React.ReactNode;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}

export function OrderDetailsDialog({
  order,
  items,
  statusHistory,
  onUpdated,
  children,
  open,
  onOpenChange,
}: Props) {
  const t = useTranslations('Features.dashboard.details');
  const tRow = useTranslations('Features.dashboard.table.row');
  const locale = useLocale();
  const router = useRouter();
  const status: OrderStatus = order.status;
  const paymentStatus: PaymentStatus = order.paymentStatus;
  const [isUpdating, setIsUpdating] = useState(false);

  const nextStatus = NEXT_STATUS[status];
  const nextStatusLabel = nextStatus ? tRow(`actions.${nextStatus}`) : null;
  const sortedHistory = [...statusHistory].sort(
    (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
  );

  const changeStatus = async (newStatus: OrderStatus) => {
    try {
      setIsUpdating(true);
      await updateStatus(order.id, newStatus);
      onUpdated(order.id, { status: newStatus });
      router.refresh();
    } catch (error) {
      toast({
        title: t('errors.updateStatus'),
        description: (error as Error).message,
        variant: 'destructive',
      });
    } finally {
      setIsUpdating(false);
    }
  };

  const togglePayment = async () => {
    const nextPayment =
      paymentStatus === PAYMENT_STATUS.PAID ? PAYMENT_STATUS.UNPAID : PAYMENT_STATUS.PAID;
    try {
      setIsUpdating(true);
      await updatePaymentStatus(order.id, nextPayment);
      onUpdated(order.id, { paymentStatus: nextPayment });
      router.refresh();
    } catch (error) {
      toast({
        title: t('errors.updatePayment'),
        description: (error as Error).message,
        variant: 'destructive',
      });
    } finally {
      setIsUpdating(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
    >
      {children && <DialogTrigger asChild>{children}</DialogTrigger>}
      <DialogContent
        className="max-h-[90vh] overflow-y-auto sm:max-w-xl"
        onKeyDown={(e) => {
          if (e.key === 'Escape' && isUpdating) e.preventDefault();
        }}
      >
        <DialogHeader>
          <DialogTitle>{t('title')}</DialogTitle>
          <DialogDescription>
            <span className="font-mono">#{order.id.slice(0, 8).toUpperCase()}</span>
            {' · '}
            {formatDateTime(order.createdAt, { locale, month: 'short' })}
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-wrap items-center gap-1.5">
          <OrderSourceBadge source={order.source} />
          <OrderTypeBadge orderType={order.orderType} />
          <PaymentStatusBadge
            status={paymentStatus}
            method={order.paymentMethod}
          />
          <OrderStatusBadge status={status} />
        </div>

        <dl className="grid gap-3 rounded-xl border bg-muted/30 p-4 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-xs text-muted-foreground">{t('customer')}</dt>
            <dd className="font-medium">{order.contactName || '—'}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">{t('phone')}</dt>
            <dd className="font-mono">{order.contactPhone || '—'}</dd>
          </div>
          {order.orderType === 'delivery' && (
            <div className="sm:col-span-2">
              <dt className="text-xs text-muted-foreground">{t('deliveryAddress')}</dt>
              <dd>{order.deliveryAddress || '—'}</dd>
            </div>
          )}
          {order.notes && (
            <div className="sm:col-span-2">
              <dt className="text-xs text-muted-foreground">{t('notes')}</dt>
              <dd>{order.notes}</dd>
            </div>
          )}
          <div>
            <dt className="text-xs text-muted-foreground">{t('takenBy')}</dt>
            <dd>{order.takenBy?.name ?? '—'}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">{t('total')}</dt>
            <dd className="font-mono font-semibold">{formatMoney(order.total)}</dd>
          </div>
        </dl>

        <div>
          <h3 className="mb-2 text-sm font-medium">{t('items')}</h3>
          <ul className="space-y-1.5">
            {items.map(({ id, name, quantity, subtotal }) => (
              <li
                key={id}
                className="flex items-center justify-between rounded-lg bg-muted/40 px-3 py-2 text-sm"
              >
                <span>
                  <span className="font-mono text-muted-foreground">{quantity}×</span> {name}
                </span>
                <span className="font-mono text-xs">{formatMoney(subtotal)}</span>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <h3 className="mb-2 text-sm font-medium">{t('statusHistory')}</h3>
          <ol className="space-y-1.5 border-l-2 border-border pl-4">
            {sortedHistory.map(({ status: historyStatus, createdAt }, index) => (
              <li
                key={`${historyStatus}-${new Date(createdAt).getTime()}-${index}`}
                className="flex items-center justify-between gap-2 text-xs"
              >
                <OrderStatusBadge status={historyStatus} />
                <span className="font-mono text-muted-foreground">
                  {formatDateTime(createdAt, { locale, month: 'short' })}
                </span>
              </li>
            ))}
          </ol>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-4">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void togglePayment()}
            disabled={isUpdating}
          >
            {paymentStatus === PAYMENT_STATUS.PAID ? t('markUnpaid') : t('markPaid')}
          </Button>
          <div className="flex flex-wrap items-center gap-2">
            {canCancel(status) && (
              <Button
                type="button"
                variant="destructive-soft"
                size="sm"
                onClick={() => void changeStatus(ORDER_STATUS.CANCELLED)}
                disabled={isUpdating}
              >
                {tRow('actions.cancelled')}
              </Button>
            )}
            {nextStatus && (
              <Button
                type="button"
                size="sm"
                onClick={() => void changeStatus(nextStatus)}
                disabled={isUpdating}
              >
                {isUpdating && <Loader2 className="mr-1.5 size-3.5 animate-spin" />}
                {nextStatusLabel}
              </Button>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
