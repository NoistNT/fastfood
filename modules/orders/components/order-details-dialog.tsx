'use client';

import type { DeliveryDriverOption } from '@/modules/orders/queries';

import { useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import {
  History,
  Loader2,
  MapPin,
  MessageSquareText,
  Phone,
  ShoppingBag,
  Truck,
  User,
} from 'lucide-react';

import { toast } from '@/modules/core/hooks/use-toast';
import { formatDateTime } from '@/lib/dates';
import { formatMoney } from '@/lib/money';
import { Button } from '@/modules/core/ui/button';
import { ConfirmationDialog } from '@/modules/core/ui/confirmation-dialog';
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
import { OrderMoneySummary } from '@/modules/orders/components/order-money-summary';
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

type ActivityEvent =
  | {
      kind: 'status';
      id: string;
      createdAt: Date;
      actor: OrderActor | null;
      status: OrderStatus;
    }
  | {
      kind: 'payment';
      id: string;
      createdAt: Date;
      actor: OrderActor | null;
      paymentStatus: PaymentStatus;
    };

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
  const tOrders = useTranslations('Features.dashboard.orders');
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
  const [cancelOpen, setCancelOpen] = useState(false);

  const nextStatus = NEXT_STATUS[status];
  const nextStatusLabel = nextStatus ? tRow(`actions.${nextStatus}`) : null;
  const needsFee =
    isDelivery &&
    order.deliveryFee === null &&
    (nextStatus === ORDER_STATUS.READY || nextStatus === ORDER_STATUS.COMPLETED);
  const needsDriver = isDelivery && nextStatus === ORDER_STATUS.COMPLETED && !order.deliveredBy;
  const nextStatusBlocked = needsFee || needsDriver;
  const nextStatusBlockedReason = needsFee
    ? t('deliveryFeeHint')
    : needsDriver
      ? t('deliveryDriverHint')
      : undefined;

  const activity: ActivityEvent[] = [
    ...statusHistory.map((entry) => ({
      kind: 'status' as const,
      id: entry.id || `${entry.status}-${new Date(entry.createdAt).getTime()}`,
      createdAt: new Date(entry.createdAt),
      actor: entry.changedBy,
      status: entry.status,
    })),
    ...paymentHistory.map((entry) => ({
      kind: 'payment' as const,
      id: entry.id,
      createdAt: new Date(entry.createdAt),
      actor: entry.changedBy,
      paymentStatus: entry.paymentStatus,
    })),
  ].sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
  const busy = isUpdating || isFeeSaving || isDriverSaving;

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen && busy) return;
    onOpenChange?.(nextOpen);
  };

  const changeStatus = async (newStatus: OrderStatus): Promise<boolean> => {
    try {
      setIsUpdating(true);
      await updateStatus(order.id, newStatus);
      onUpdated(order.id, { status: newStatus });
      router.refresh();
      return true;
    } catch (error) {
      toast({
        title: t('errors.updateStatus'),
        description: (error as Error).message,
        variant: 'destructive',
      });
      return false;
    } finally {
      setIsUpdating(false);
    }
  };

  const confirmCancel = async () => {
    const ok = await changeStatus(ORDER_STATUS.CANCELLED);
    if (ok) setCancelOpen(false);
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
    <>
      <Dialog
        open={open}
        onOpenChange={handleOpenChange}
      >
        {children && <DialogTrigger asChild>{children}</DialogTrigger>}
        <DialogContent
          className="flex max-h-[90vh] flex-col gap-0 overflow-hidden p-0 sm:max-w-xl max-sm:inset-0 max-sm:top-0 max-sm:left-0 max-sm:h-dvh max-sm:max-h-none max-sm:w-screen max-sm:max-w-none max-sm:translate-x-0 max-sm:translate-y-0 max-sm:rounded-none max-sm:border-0"
          onKeyDown={(e) => {
            if (e.key === 'Escape' && busy) e.preventDefault();
          }}
        >
          <DialogHeader className="shrink-0 px-4 pb-3 pt-4 pr-14 sm:px-6 sm:pt-6 sm:pr-12">
            <DialogTitle>{order.contactName || tOrders('unnamedCustomer')}</DialogTitle>
            <DialogDescription>
              <span className="font-mono">#{order.id.slice(0, 8).toUpperCase()}</span>
              {' · '}
              {formatDateTime(order.createdAt, { locale, month: 'short' })}
            </DialogDescription>
          </DialogHeader>

          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 pb-4 sm:px-6">
            <div className="flex flex-wrap items-center gap-1.5">
              <OrderSourceBadge source={order.source} />
              <OrderTypeBadge orderType={order.orderType} />
              <PaymentStatusBadge
                status={paymentStatus}
                method={order.paymentMethod}
              />
              <OrderStatusBadge status={status} />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <section className="space-y-2.5 rounded-xl border p-3">
                <h3 className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  <User
                    className="size-3.5"
                    aria-hidden="true"
                  />
                  {t('contact')}
                </h3>
                <dl className="space-y-2 text-sm">
                  <div className="flex items-start gap-2">
                    <Phone
                      className="mt-0.5 size-3.5 shrink-0 text-muted-foreground"
                      aria-hidden="true"
                    />
                    <div className="min-w-0">
                      <dt className="text-xs text-muted-foreground">{t('phone')}</dt>
                      <dd className="break-all font-mono text-xs">{order.contactPhone || '—'}</dd>
                    </div>
                  </div>
                  {isDelivery && (
                    <div className="flex items-start gap-2">
                      <MapPin
                        className="mt-0.5 size-3.5 shrink-0 text-muted-foreground"
                        aria-hidden="true"
                      />
                      <div className="min-w-0">
                        <dt className="text-xs text-muted-foreground">{t('deliveryAddress')}</dt>
                        <dd>{order.deliveryAddress || '—'}</dd>
                      </div>
                    </div>
                  )}
                  {order.notes && (
                    <div className="flex items-start gap-2">
                      <MessageSquareText
                        className="mt-0.5 size-3.5 shrink-0 text-muted-foreground"
                        aria-hidden="true"
                      />
                      <div className="min-w-0">
                        <dt className="text-xs text-muted-foreground">{t('notes')}</dt>
                        <dd>{order.notes}</dd>
                      </div>
                    </div>
                  )}
                </dl>
              </section>

              <section className="space-y-2.5 rounded-xl border p-3">
                <h3 className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  <Truck
                    className="size-3.5"
                    aria-hidden="true"
                  />
                  {t('fulfillment')}
                </h3>
                <dl className="space-y-2 text-sm">
                  <div className="flex items-start gap-2">
                    <User
                      className="mt-0.5 size-3.5 shrink-0 text-muted-foreground"
                      aria-hidden="true"
                    />
                    <div className="min-w-0">
                      <dt className="text-xs text-muted-foreground">{t('takenBy')}</dt>
                      <dd>{order.takenBy?.name ?? '—'}</dd>
                    </div>
                  </div>
                  {isDelivery && (
                    <div className="flex items-start gap-2">
                      <Truck
                        className="mt-0.5 size-3.5 shrink-0 text-muted-foreground"
                        aria-hidden="true"
                      />
                      <div className="min-w-0">
                        <dt className="text-xs text-muted-foreground">{t('deliveryDriver')}</dt>
                        <dd>{order.deliveredBy?.name ?? t('unassignedDriver')}</dd>
                      </div>
                    </div>
                  )}
                </dl>
                <div className="border-t pt-2.5">
                  <OrderMoneySummary
                    subtotal={order.subtotal}
                    deliveryFee={order.deliveryFee}
                    total={order.total}
                  />
                </div>
              </section>
            </div>

            {isDelivery && !isTerminal && !readOnly && (
              <div className="space-y-3 rounded-xl border p-3">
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
                        {isFeeSaving && (
                          <Loader2
                            className="size-3.5 animate-spin"
                            aria-hidden="true"
                          />
                        )}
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
              <h3 className="mb-2 flex items-center gap-1.5 text-sm font-medium">
                <ShoppingBag
                  className="size-4 text-muted-foreground"
                  aria-hidden="true"
                />
                {t('items')}
              </h3>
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
              <h3 className="mb-2 flex items-center gap-1.5 text-sm font-medium">
                <History
                  className="size-4 text-muted-foreground"
                  aria-hidden="true"
                />
                {t('activity')}
              </h3>
              <ol className="space-y-2 border-l-2 border-border pl-4">
                {activity.map((event) => (
                  <li
                    key={`${event.kind}-${event.id}`}
                    className="flex items-center justify-between gap-2 text-xs"
                  >
                    <span className="flex min-w-0 flex-wrap items-center gap-2">
                      {event.kind === 'status' ? (
                        <OrderStatusBadge status={event.status} />
                      ) : (
                        <PaymentStatusBadge
                          status={event.paymentStatus}
                          method={order.paymentMethod}
                        />
                      )}
                      {event.actor && (
                        <span className="truncate text-muted-foreground">{event.actor.name}</span>
                      )}
                    </span>
                    <span className="shrink-0 font-mono text-muted-foreground">
                      {formatDateTime(event.createdAt, { locale, month: 'short' })}
                    </span>
                  </li>
                ))}
              </ol>
            </div>
          </div>

          {!readOnly && (
            <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t px-4 py-3 sm:px-6 sm:py-4">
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
                    onClick={() => setCancelOpen(true)}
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
                    disabled={busy || nextStatusBlocked}
                    title={nextStatusBlockedReason}
                  >
                    {isUpdating && (
                      <Loader2
                        className="mr-1.5 size-3.5 animate-spin"
                        aria-hidden="true"
                      />
                    )}
                    {nextStatusLabel}
                  </Button>
                )}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
      <ConfirmationDialog
        open={cancelOpen}
        onOpenChange={setCancelOpen}
        title={tOrders('cancelConfirmTitle')}
        description={tOrders('cancelConfirmDescription', {
          name: order.contactName || tOrders('unnamedCustomer'),
        })}
        onConfirm={() => void confirmCancel()}
        isLoading={isUpdating}
        cancelText={tOrders('cancelKeep')}
        confirmText={tRow('actions.cancelled')}
      />
    </>
  );
}
