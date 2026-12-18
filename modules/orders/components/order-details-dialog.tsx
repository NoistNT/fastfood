'use client';

import type { DeliveryDriverOption } from '@/modules/orders/queries';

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
import { Input } from '@/modules/core/ui/input';
import {
  assignDeliveryDriver,
  updateDeliveryFee,
  updatePaymentStatus,
  updateStatus,
} from '@/modules/orders/actions/actions';
import { OrderStatusBadge } from '@/modules/orders/components/order-status-badge';
import { PaymentStatusBadge } from '@/modules/orders/components/payment-status-badge';
import { OrderSourceBadge, OrderTypeBadge } from '@/modules/orders/components/order-meta-badges';
import { NEXT_STATUS, canCancel } from '@/modules/orders/helpers';
import {
  ORDER_STATUS,
  ORDER_TYPE,
  PAYMENT_STATUS,
  type OrderActor,
  type OrderPaymentHistoryView,
  type OrderProductView,
  type OrderSource,
  type OrderStatus,
  type OrderStatusHistoryView,
  type OrderType,
  type PaymentMethod,
  type PaymentStatus,
} from '@/modules/orders/types';

export interface OrderDetailsData {
  id: string;
  subtotal: string;
  deliveryFee: string | null;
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
  takenBy: OrderActor | null;
  deliveredBy: OrderActor | null;
}

export type OrderDetailsPatch = Partial<
  Pick<
    OrderDetailsData,
    'status' | 'paymentStatus' | 'deliveryFee' | 'deliveredBy' | 'subtotal' | 'total'
  >
>;

interface Props {
  order: OrderDetailsData;
  items: OrderProductView[];
  drivers: DeliveryDriverOption[];
  statusHistory: OrderStatusHistoryView[];
  paymentHistory: OrderPaymentHistoryView[];
  onUpdated: (id: string, patch: OrderDetailsPatch) => void;
  children?: React.ReactNode;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  readOnly?: boolean;
}

export function OrderDetailsDialog({
  order,
  items,
  drivers,
  statusHistory,
  paymentHistory,
  onUpdated,
  children,
  open,
  onOpenChange,
  readOnly = false,
}: Props) {
  const t = useTranslations('Features.dashboard.details');
  const tRow = useTranslations('Features.dashboard.table.row');
  const locale = useLocale();
  const router = useRouter();
  const status: OrderStatus = order.status;
  const paymentStatus: PaymentStatus = order.paymentStatus;
  const isDelivery = order.orderType === ORDER_TYPE.DELIVERY;
  const isTerminal = status === ORDER_STATUS.COMPLETED || status === ORDER_STATUS.CANCELLED;
  const [isUpdating, setIsUpdating] = useState(false);
  const [isFeeSaving, setIsFeeSaving] = useState(false);
  const [isDriverSaving, setIsDriverSaving] = useState(false);
  const [feeInput, setFeeInput] = useState(order.deliveryFee ?? '');

  const nextStatus = NEXT_STATUS[status];
  const nextStatusLabel = nextStatus ? tRow(`actions.${nextStatus}`) : null;
  const sortedHistory = [...statusHistory].sort(
    (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
  );
  const sortedPaymentHistory = [...paymentHistory].sort(
    (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
  );
  const busy = isUpdating || isFeeSaving || isDriverSaving;

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen && busy) return;
    onOpenChange?.(nextOpen);
  };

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

  const saveDeliveryFee = async () => {
    try {
      setIsFeeSaving(true);
      const result = await updateDeliveryFee(order.id, feeInput.trim() || null);
      setFeeInput(result.deliveryFee ?? '');
      onUpdated(order.id, { deliveryFee: result.deliveryFee, total: result.total });
      router.refresh();
    } catch (error) {
      toast({
        title: t('errors.updateDeliveryFee'),
        description: (error as Error).message,
        variant: 'destructive',
      });
    } finally {
      setIsFeeSaving(false);
    }
  };

  const changeDriver = async (driverId: string) => {
    try {
      setIsDriverSaving(true);
      await assignDeliveryDriver(order.id, driverId || null);
      const driver = drivers.find((candidate) => candidate.id === driverId) ?? null;
      onUpdated(order.id, { deliveredBy: driver ? { id: driver.id, name: driver.name } : null });
      router.refresh();
    } catch (error) {
      toast({
        title: t('errors.updateDriver'),
        description: (error as Error).message,
        variant: 'destructive',
      });
    } finally {
      setIsDriverSaving(false);
    }
  };

  const selectClass =
    'h-9 w-full rounded-md border border-input bg-background px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:opacity-50';

  return (
    <Dialog
      open={open}
      onOpenChange={handleOpenChange}
    >
      {children && <DialogTrigger asChild>{children}</DialogTrigger>}
      <DialogContent
        className="max-h-[90vh] overflow-y-auto sm:max-w-xl"
        onKeyDown={(e) => {
          if (e.key === 'Escape' && busy) e.preventDefault();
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
          {isDelivery && (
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
          {isDelivery && (
            <>
              <div>
                <dt className="text-xs text-muted-foreground">{t('deliveryDriver')}</dt>
                <dd>{order.deliveredBy?.name ?? t('unassignedDriver')}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">{t('subtotal')}</dt>
                <dd className="font-mono">{formatMoney(order.subtotal)}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">{t('deliveryFee')}</dt>
                <dd className="font-mono">
                  {order.deliveryFee !== null
                    ? formatMoney(order.deliveryFee)
                    : t('deliveryFeeNotSet')}
                </dd>
              </div>
            </>
          )}
          <div>
            <dt className="text-xs text-muted-foreground">{t('total')}</dt>
            <dd className="font-mono font-semibold">{formatMoney(order.total)}</dd>
          </div>
        </dl>

        {isDelivery && !isTerminal && !readOnly && (
          <div className="space-y-3 rounded-xl border p-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label
                  htmlFor="detail-delivery-fee"
                  className="text-xs font-medium"
                >
                  {t('deliveryFee')}
                </label>
                <div className="flex gap-2">
                  <Input
                    id="detail-delivery-fee"
                    inputMode="decimal"
                    value={feeInput}
                    onChange={(event) => setFeeInput(event.target.value)}
                    placeholder={t('feePlaceholder')}
                    disabled={isFeeSaving}
                  />
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => void saveDeliveryFee()}
                    disabled={isFeeSaving}
                  >
                    {isFeeSaving && <Loader2 className="size-3.5 animate-spin" />}
                    {isFeeSaving ? t('savingFee') : t('saveFee')}
                  </Button>
                </div>
              </div>
              <div className="space-y-1.5">
                <label
                  htmlFor="detail-delivery-driver"
                  className="text-xs font-medium"
                >
                  {t('deliveryDriver')}
                </label>
                <select
                  id="detail-delivery-driver"
                  value={order.deliveredBy?.id ?? ''}
                  onChange={(event) => void changeDriver(event.target.value)}
                  disabled={isDriverSaving}
                  className={selectClass}
                >
                  <option value="">{t('unassignedDriver')}</option>
                  {drivers.map((driver) => (
                    <option
                      key={driver.id}
                      value={driver.id}
                    >
                      {driver.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            {order.deliveryFee === null && (
              <p
                role="status"
                className="text-xs text-warning"
              >
                {t('deliveryFeeHint')}
              </p>
            )}
            {order.deliveryFee !== null && !order.deliveredBy && (
              <p
                role="status"
                className="text-xs text-warning"
              >
                {t('deliveryDriverHint')}
              </p>
            )}
          </div>
        )}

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
            {sortedHistory.map(({ status: historyStatus, createdAt, changedBy }, index) => (
              <li
                key={`${historyStatus}-${new Date(createdAt).getTime()}-${index}`}
                className="flex items-center justify-between gap-2 text-xs"
              >
                <span className="flex min-w-0 items-center gap-2">
                  <OrderStatusBadge status={historyStatus} />
                  {changedBy && (
                    <span className="truncate text-muted-foreground">{changedBy.name}</span>
                  )}
                </span>
                <span className="shrink-0 font-mono text-muted-foreground">
                  {formatDateTime(createdAt, { locale, month: 'short' })}
                </span>
              </li>
            ))}
          </ol>
        </div>

        {sortedPaymentHistory.length > 0 && (
          <div>
            <h3 className="mb-2 text-sm font-medium">{t('paymentHistory')}</h3>
            <ol className="space-y-1.5 border-l-2 border-border pl-4">
              {sortedPaymentHistory.map(
                ({ paymentStatus: historyStatus, createdAt, changedBy }, index) => (
                  <li
                    key={`${historyStatus}-${new Date(createdAt).getTime()}-${index}`}
                    className="flex items-center justify-between gap-2 text-xs"
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <PaymentStatusBadge
                        status={historyStatus}
                        method={order.paymentMethod}
                      />
                      {changedBy && (
                        <span className="truncate text-muted-foreground">{changedBy.name}</span>
                      )}
                    </span>
                    <span className="shrink-0 font-mono text-muted-foreground">
                      {formatDateTime(createdAt, { locale, month: 'short' })}
                    </span>
                  </li>
                )
              )}
            </ol>
          </div>
        )}

        {!readOnly && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-4">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void togglePayment()}
              disabled={busy}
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
                  disabled={busy}
                >
                  {tRow('actions.cancelled')}
                </Button>
              )}
              {nextStatus && (
                <Button
                  type="button"
                  size="sm"
                  onClick={() => void changeStatus(nextStatus)}
                  disabled={busy}
                >
                  {isUpdating && <Loader2 className="mr-1.5 size-3.5 animate-spin" />}
                  {nextStatusLabel}
                </Button>
              )}
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
