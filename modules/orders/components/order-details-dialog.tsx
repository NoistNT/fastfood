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
import { Loader2, MoreHorizontal, ShoppingBag } from 'lucide-react';

import { formatDateTime } from '@/lib/dates';
import { formatMoney, isValidDeliveryFee } from '@/lib/money';
import { Button } from '@/modules/core/ui/button';
import { ConfirmationDialog } from '@/modules/core/ui/confirmation-dialog';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/modules/core/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/modules/core/ui/dropdown-menu';
import { OrderDetailsActivity } from '@/modules/orders/components/order-details-activity';
import { OrderDetailsContact } from '@/modules/orders/components/order-details-contact';
import { OrderDetailsDeliveryControls } from '@/modules/orders/components/order-details-delivery-controls';
import { OrderDetailsFulfillment } from '@/modules/orders/components/order-details-fulfillment';
import { OrderMoneySummary } from '@/modules/orders/components/order-money-summary';
import { OrderStatusBadge } from '@/modules/orders/components/order-status-badge';
import { PaymentStatusBadge } from '@/modules/orders/components/payment-status-badge';
import { OrderSourceMeta, OrderTypeMeta } from '@/modules/orders/components/order-meta-badges';
import {
  canCancel,
  isDeliveryFeePending,
  isTerminalStatus,
  mergeOrderActivity,
  toOrderDetailsData,
} from '@/modules/orders/helpers';
import { getNextStepBlockers } from '@/modules/orders/requirements';
import {
  ORDER_STATUS,
  ORDER_TYPE,
  PAYMENT_METHOD,
  PAYMENT_STATUS,
  type PaymentMethod,
} from '@/modules/orders/types';
import { useOrderMutations } from '@/modules/orders/use-order-mutations';
import { useDialogAction } from '@/modules/core/hooks/use-dialog-action';

interface Props {
  view: DashboardOrderView;
  mode: 'manage' | 'readOnly';
  drivers?: DeliveryDriverOption[];
  onUpdated?: (id: string, patch: OrderDetailsPatch) => void;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  ageLabel?: string;
  initialFocus?: 'fee' | 'driver';
}

export function OrderDetailsDialog({
  view,
  mode,
  drivers = [],
  onUpdated,
  open,
  onOpenChange,
  ageLabel,
  initialFocus,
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
  const incomingFee = order.deliveryFee ?? '';
  const incomingDriverId = order.deliveredBy?.id ?? '';
  const [stateOrderId, setStateOrderId] = useState(order.id);
  const [syncedFee, setSyncedFee] = useState(incomingFee);
  const [syncedDriverId, setSyncedDriverId] = useState(incomingDriverId);
  const [feeInput, setFeeInput] = useState(incomingFee);
  const [savedFee, setSavedFee] = useState(incomingFee);
  const [driverInput, setDriverInput] = useState(incomingDriverId);
  const [savedDriverId, setSavedDriverId] = useState(incomingDriverId);
  const [feeSaved, setFeeSaved] = useState(false);
  const [driverSaved, setDriverSaved] = useState(false);
  const [removeFeeOpen, setRemoveFeeOpen] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);

  if (stateOrderId !== order.id) {
    setStateOrderId(order.id);
    setSyncedFee(incomingFee);
    setSyncedDriverId(incomingDriverId);
    setFeeInput(incomingFee);
    setSavedFee(incomingFee);
    setDriverInput(incomingDriverId);
    setSavedDriverId(incomingDriverId);
    setFeeSaved(false);
    setDriverSaved(false);
    setRemoveFeeOpen(false);
    setCancelOpen(false);
  } else {
    if (syncedFee !== incomingFee) {
      setSyncedFee(incomingFee);
      setFeeInput((current) => (current.trim() === savedFee ? incomingFee : current));
      setSavedFee(incomingFee);
      setFeeSaved(false);
    }
    if (syncedDriverId !== incomingDriverId) {
      setSyncedDriverId(incomingDriverId);
      setDriverInput((current) => (current === savedDriverId ? incomingDriverId : current));
      setSavedDriverId(incomingDriverId);
      setDriverSaved(false);
    }
  }

  const {
    isUpdating,
    isFeeSaving,
    isDriverSaving,
    busy,
    changeStatus: runChangeStatus,
    changePayment: runChangePayment,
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

  const { handleOpenChange } = useDialogAction((nextOpen) => onOpenChange?.(nextOpen), {
    isBusy: busy,
  });

  const feeTrimmed = feeInput.trim();
  const feeDirty = feeTrimmed !== savedFee;
  const feeError =
    feeTrimmed !== '' && !isValidDeliveryFee(feeTrimmed) ? t('deliveryFeeInvalid') : undefined;
  const feeRemovalPending = feeDirty && feeTrimmed === '' && savedFee !== '';
  const driverDirty = driverInput !== savedDriverId;

  const changeStatus = (newStatus: OrderStatus): Promise<boolean> =>
    runChangeStatus(order.id, newStatus, t('errors.updateStatus'));

  const changePayment = (status: PaymentStatus, method: PaymentMethod | null) =>
    runChangePayment(order.id, status, method, t('errors.updatePayment'));

  const saveDeliveryFeeValue = async (value: string): Promise<boolean> => {
    const result = await runSaveDeliveryFee(order.id, value, t('errors.updateDeliveryFee'));
    if (!result) return false;
    setFeeInput(result.deliveryFee ?? '');
    setSavedFee(result.deliveryFee ?? '');
    setFeeSaved(true);
    return true;
  };

  const handleSaveFee = () => {
    if (!feeDirty || feeError || isFeeSaving) return;
    if (feeRemovalPending) {
      setRemoveFeeOpen(true);
      return;
    }
    void saveDeliveryFeeValue(feeTrimmed);
  };

  const changeDriver = async (driverId: string): Promise<boolean> => {
    const ok = await runChangeDriver(order.id, driverId, t('errors.updateDriver'));
    if (ok) {
      setSavedDriverId(driverId);
      setDriverSaved(true);
    }
    return ok;
  };

  const handleSaveDriver = () => {
    if (!driverDirty || isDriverSaving) return;
    void changeDriver(driverInput);
  };

  const showDeliveryDriver = isDelivery && (readOnly || isTerminal);

  return (
    <>
      <Dialog
        open={open}
        onOpenChange={handleOpenChange}
      >
        <DialogContent
          className="flex max-h-[90vh] flex-col gap-0 overflow-hidden p-0 sm:max-w-xl max-sm:inset-0 max-sm:top-0 max-sm:left-0 max-sm:h-dvh max-sm:max-h-none max-sm:w-screen max-sm:max-w-none max-sm:translate-x-0 max-sm:translate-y-0 max-sm:rounded-none max-sm:border-0"
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            const focusId =
              initialFocus === 'fee'
                ? 'detail-delivery-fee'
                : initialFocus === 'driver'
                  ? 'detail-delivery-driver'
                  : 'order-details-title';
            const target =
              document.getElementById(focusId) ?? document.getElementById('order-details-title');
            target?.focus();
          }}
        >
          <DialogHeader className="shrink-0 border-b px-4 pb-3 pt-4 pr-14 text-left sm:px-6 sm:pb-4 sm:pt-6 sm:pr-12">
            <div className="flex flex-wrap items-center gap-2">
              <DialogTitle
                id="order-details-title"
                tabIndex={-1}
                className="focus-visible:outline-hidden"
              >
                {order.contactName || tOrders('unnamedCustomer')}
              </DialogTitle>
              <OrderStatusBadge status={status} />
            </div>
            <DialogDescription className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs">
              <span className="font-mono">#{order.id.slice(0, 8).toUpperCase()}</span>
              <span aria-hidden="true">·</span>
              <time
                dateTime={new Date(order.createdAt).toISOString()}
                className="font-mono"
              >
                {formatDateTime(order.createdAt, { locale, month: 'short' })}
              </time>
              {ageLabel && (
                <>
                  <span aria-hidden="true">·</span>
                  <span aria-label={tOrders('elapsedAge', { age: ageLabel })}>{ageLabel}</span>
                </>
              )}
            </DialogDescription>
          </DialogHeader>

          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 pb-6 scroll-pb-8 sm:px-6">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-muted-foreground">
              <OrderSourceMeta source={order.source} />
              <OrderTypeMeta orderType={order.orderType} />
              <PaymentStatusBadge
                status={paymentStatus}
                method={order.paymentMethod}
              />
            </div>

            <div className="grid min-w-0 gap-3 rounded-xl border p-3 sm:grid-cols-2 sm:gap-0">
              <OrderDetailsContact
                order={order}
                isDelivery={isDelivery}
              />
              <OrderDetailsFulfillment
                order={order}
                isDelivery={isDelivery}
                showDeliveryDriver={showDeliveryDriver}
              />
            </div>

            {isDelivery && !isTerminal && !readOnly && (
              <OrderDetailsDeliveryControls
                order={order}
                drivers={drivers}
                fee={{
                  input: feeInput,
                  error: feeError,
                  dirty: feeDirty,
                  saved: feeSaved,
                  saving: isFeeSaving,
                  onChange: (value) => {
                    setFeeInput(value);
                    setFeeSaved(false);
                  },
                  onSave: handleSaveFee,
                }}
                driver={{
                  value: driverInput,
                  dirty: driverDirty,
                  saved: driverSaved,
                  saving: isDriverSaving,
                  onChange: (driverId) => {
                    setDriverInput(driverId);
                    setDriverSaved(false);
                  },
                  onSave: handleSaveDriver,
                }}
                showAttentionHints={!nextStatusBlockedReason}
              />
            )}

            <div className="min-w-0">
              <h3 className="mb-2 flex items-center gap-1.5 text-sm font-medium">
                <ShoppingBag
                  className="size-4 text-muted-foreground"
                  aria-hidden="true"
                />
                {t('items')}
              </h3>
              <div className="rounded-xl border">
                <ul className="divide-y divide-border">
                  {items.map(({ id, name, quantity, subtotal }) => (
                    <li
                      key={id}
                      className="flex min-w-0 items-start justify-between gap-3 px-3 py-2 text-sm"
                    >
                      <span className="min-w-0 break-words">
                        <span className="font-mono text-xs text-muted-foreground">{quantity}×</span>{' '}
                        {name}
                      </span>
                      <span className="shrink-0 font-mono text-xs">
                        {formatMoney(subtotal, { locale })}
                      </span>
                    </li>
                  ))}
                </ul>
                <div className="border-t p-3">
                  <OrderMoneySummary
                    subtotal={order.subtotal}
                    deliveryFee={order.deliveryFee}
                    total={order.total}
                    showDelivery={isDelivery}
                    feePending={isDeliveryFeePending(order)}
                  />
                </div>
              </div>
            </div>

            <OrderDetailsActivity
              events={activity}
              paymentMethod={order.paymentMethod}
            />
          </div>

          {!readOnly && (
            <div className="flex shrink-0 flex-col gap-2 border-t px-4 py-3 sm:px-6 sm:py-4">
              {nextStatus && nextStatusBlockedReason && (
                <p
                  id="order-next-blocked-reason"
                  role="status"
                  className="text-xs text-warning"
                >
                  {nextStatusBlockedReason}
                </p>
              )}
              <div className="flex flex-wrap items-center justify-between gap-2">
                {paymentStatus === PAYMENT_STATUS.PAID ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => void changePayment(PAYMENT_STATUS.UNPAID, null)}
                    disabled={busy}
                  >
                    {t('markUnpaid')}
                  </Button>
                ) : (
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={busy}
                      >
                        {t('markPaid')}
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="start">
                      {[PAYMENT_METHOD.CASH, PAYMENT_METHOD.TRANSFER].map((method) => (
                        <DropdownMenuItem
                          key={method}
                          disabled={busy}
                          onSelect={() => void changePayment(PAYMENT_STATUS.PAID, method)}
                        >
                          {tRow(`paymentMethod.${method}`)}
                        </DropdownMenuItem>
                      ))}
                    </DropdownMenuContent>
                  </DropdownMenu>
                )}
                <div className="flex items-center gap-2">
                  {canCancel(status) && (
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          aria-label={t('moreActions')}
                          disabled={busy}
                        >
                          <MoreHorizontal
                            className="size-4"
                            aria-hidden="true"
                          />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem
                          className="text-destructive focus:text-destructive"
                          disabled={busy}
                          onSelect={() => setCancelOpen(true)}
                        >
                          {tRow('actions.cancelled')}
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  )}
                  {nextStatus && (
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => void changeStatus(nextStatus)}
                      disabled={busy || blocked}
                      title={nextStatusBlockedReason}
                      aria-describedby={
                        nextStatusBlockedReason ? 'order-next-blocked-reason' : undefined
                      }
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
        onConfirm={() => changeStatus(ORDER_STATUS.CANCELLED)}
        cancelText={tOrders('cancelKeep')}
        confirmText={tRow('actions.cancelled')}
      />
      <ConfirmationDialog
        open={removeFeeOpen}
        onOpenChange={setRemoveFeeOpen}
        title={t('removeFeeTitle')}
        description={t('removeFeeDescription')}
        onConfirm={() => saveDeliveryFeeValue('')}
        cancelText={t('removeFeeCancel')}
        confirmText={t('removeFeeConfirm')}
      />
    </>
  );
}
