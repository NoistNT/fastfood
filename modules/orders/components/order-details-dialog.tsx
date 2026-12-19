'use client';

import type { DeliveryDriverOption } from '@/modules/orders/queries';
import type {
  DashboardOrderView,
  OrderDetailsPatch,
  OrderStatus,
  PaymentStatus,
} from '@/modules/orders/types';

import { useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { Loader2, ShoppingBag } from 'lucide-react';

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
import { OrderDetailsActivity } from '@/modules/orders/components/order-details-activity';
import { OrderDetailsContact } from '@/modules/orders/components/order-details-contact';
import { OrderDetailsDeliveryControls } from '@/modules/orders/components/order-details-delivery-controls';
import { OrderDetailsFulfillment } from '@/modules/orders/components/order-details-fulfillment';
import { OrderStatusBadge } from '@/modules/orders/components/order-status-badge';
import { PaymentStatusBadge } from '@/modules/orders/components/payment-status-badge';
import { OrderSourceBadge, OrderTypeBadge } from '@/modules/orders/components/order-meta-badges';
import {
  canCancel,
  isTerminalStatus,
  mergeOrderActivity,
  toOrderDetailsData,
} from '@/modules/orders/helpers';
import { getNextStepBlockers } from '@/modules/orders/requirements';
import { ORDER_STATUS, ORDER_TYPE, PAYMENT_STATUS } from '@/modules/orders/types';
import { useOrderMutations } from '@/modules/orders/use-order-mutations';

export type { OrderDetailsData, OrderDetailsPatch } from '@/modules/orders/types';

interface Props {
  view: DashboardOrderView;
  mode: 'manage' | 'readOnly';
  drivers?: DeliveryDriverOption[];
  onUpdated?: (id: string, patch: OrderDetailsPatch) => void;
  children?: React.ReactNode;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}

export function OrderDetailsDialog({
  view,
  mode,
  drivers = [],
  onUpdated,
  children,
  open,
  onOpenChange,
}: Props) {
  const t = useTranslations('Features.dashboard.details');
  const tOrders = useTranslations('Features.dashboard.orders');
  const tRow = useTranslations('Features.dashboard.table.row');
  const locale = useLocale();
  const readOnly = mode === 'readOnly';
  const order = toOrderDetailsData(view);
  const { items, order: orderView } = view;
  const status: OrderStatus = order.status;
  const paymentStatus: PaymentStatus = order.paymentStatus;
  const isDelivery = order.orderType === ORDER_TYPE.DELIVERY;
  const isTerminal = isTerminalStatus(status);
  const [feeInput, setFeeInput] = useState(order.deliveryFee ?? '');
  const [cancelOpen, setCancelOpen] = useState(false);
  const {
    isUpdating,
    isFeeSaving,
    isDriverSaving,
    busy,
    changeStatus: runChangeStatus,
    togglePayment: runTogglePayment,
    saveDeliveryFee: runSaveDeliveryFee,
    changeDriver: runChangeDriver,
  } = useOrderMutations({ drivers, onUpdated });

  const { nextStatus, feeBlocksNextStep, driverBlocksNextStep, blocked } =
    getNextStepBlockers(order);
  const nextStatusLabel = nextStatus ? tRow(`actions.${nextStatus}`) : null;
  const nextStatusBlockedReason = feeBlocksNextStep
    ? t('deliveryFeeHint')
    : driverBlocksNextStep
      ? t('deliveryDriverHint')
      : undefined;

  const activity = mergeOrderActivity(orderView.statusHistory, orderView.paymentHistory ?? []);

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen && busy) return;
    onOpenChange?.(nextOpen);
  };

  const changeStatus = (newStatus: OrderStatus): Promise<boolean> =>
    runChangeStatus(order.id, newStatus, t('errors.updateStatus'));

  const confirmCancel = async () => {
    const ok = await changeStatus(ORDER_STATUS.CANCELLED);
    if (ok) setCancelOpen(false);
  };

  const togglePayment = () => runTogglePayment(order.id, paymentStatus, t('errors.updatePayment'));

  const saveDeliveryFee = async () => {
    const result = await runSaveDeliveryFee(order.id, feeInput, t('errors.updateDeliveryFee'));
    if (result) setFeeInput(result.deliveryFee ?? '');
  };

  const changeDriver = (driverId: string) =>
    runChangeDriver(order.id, driverId, t('errors.updateDriver'));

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
                    disabled={busy || blocked}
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
