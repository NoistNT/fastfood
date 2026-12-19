'use client';

import type { DeliveryDriverOption } from '@/modules/orders/queries';

import { useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { Loader2, ShoppingBag } from 'lucide-react';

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
import {
  assignDeliveryDriver,
  updateDeliveryFee,
  updatePaymentStatus,
  updateStatus,
} from '@/modules/orders/actions/actions';
import { OrderDetailsActivity } from '@/modules/orders/components/order-details-activity';
import { OrderDetailsContact } from '@/modules/orders/components/order-details-contact';
import { OrderDetailsDeliveryControls } from '@/modules/orders/components/order-details-delivery-controls';
import { OrderDetailsFulfillment } from '@/modules/orders/components/order-details-fulfillment';
import { OrderStatusBadge } from '@/modules/orders/components/order-status-badge';
import { PaymentStatusBadge } from '@/modules/orders/components/payment-status-badge';
import { OrderSourceBadge, OrderTypeBadge } from '@/modules/orders/components/order-meta-badges';
import {
  canCancel,
  getNextStatusRequirements,
  isTerminalStatus,
  mergeOrderActivity,
} from '@/modules/orders/helpers';
import {
  ORDER_STATUS,
  ORDER_TYPE,
  PAYMENT_STATUS,
  type OrderDetailsData,
  type OrderDetailsPatch,
  type OrderPaymentHistoryView,
  type OrderProductView,
  type OrderStatus,
  type OrderStatusHistoryView,
  type PaymentStatus,
} from '@/modules/orders/types';

export type { OrderDetailsData, OrderDetailsPatch } from '@/modules/orders/types';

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
  const tOrders = useTranslations('Features.dashboard.orders');
  const tRow = useTranslations('Features.dashboard.table.row');
  const locale = useLocale();
  const router = useRouter();
  const status: OrderStatus = order.status;
  const paymentStatus: PaymentStatus = order.paymentStatus;
  const isDelivery = order.orderType === ORDER_TYPE.DELIVERY;
  const isTerminal = isTerminalStatus(status);
  const [isUpdating, setIsUpdating] = useState(false);
  const [isFeeSaving, setIsFeeSaving] = useState(false);
  const [isDriverSaving, setIsDriverSaving] = useState(false);
  const [feeInput, setFeeInput] = useState(order.deliveryFee ?? '');
  const [cancelOpen, setCancelOpen] = useState(false);

  const { nextStatus, needsFee, needsDriver } = getNextStatusRequirements(order);
  const nextStatusLabel = nextStatus ? tRow(`actions.${nextStatus}`) : null;
  const nextStatusBlocked = needsFee || needsDriver;
  const nextStatusBlockedReason = needsFee
    ? t('deliveryFeeHint')
    : needsDriver
      ? t('deliveryDriverHint')
      : undefined;

  const activity = mergeOrderActivity(statusHistory, paymentHistory);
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
              <OrderDetailsContact
                order={order}
                isDelivery={isDelivery}
              />
              <OrderDetailsFulfillment
                order={order}
                isDelivery={isDelivery}
              />
            </div>

            {isDelivery && !isTerminal && !readOnly && (
              <OrderDetailsDeliveryControls
                order={order}
                drivers={drivers}
                feeInput={feeInput}
                onFeeInputChange={setFeeInput}
                onSaveFee={() => void saveDeliveryFee()}
                onDriverChange={(driverId) => void changeDriver(driverId)}
                isFeeSaving={isFeeSaving}
                isDriverSaving={isDriverSaving}
              />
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

            <OrderDetailsActivity
              events={activity}
              paymentMethod={order.paymentMethod}
            />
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
