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
import { ArrowRight, Clock, Loader2, MoreHorizontal } from 'lucide-react';

import { formatDateTime } from '@/lib/dates';
import { isValidDeliveryFee } from '@/lib/money';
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
import {
  DETAIL_DRIVER_ID,
  DETAIL_FEE_ID,
  OrderDetailsDeliverySetup,
} from '@/modules/orders/components/order-details-delivery-setup';
import { OrderDetailsHandoff } from '@/modules/orders/components/order-details-handoff';
import { OrderDetailsLedger } from '@/modules/orders/components/order-details-ledger';
import { OrderDetailsStepper } from '@/modules/orders/components/order-details-stepper';
import { OrderStatusBadge } from '@/modules/orders/components/order-status-badge';
import { OrderSourceMeta, OrderTypeMeta } from '@/modules/orders/components/order-meta-badges';
import {
  canCancel,
  isTerminalStatus,
  mergeOrderActivity,
  toOrderDetailsData,
} from '@/modules/orders/helpers';
import { getNextStepBlockers } from '@/modules/orders/requirements';
import { buildOrderStepperSlots } from '@/modules/orders/status-presentation';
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
  const [deliverySaved, setDeliverySaved] = useState(false);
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
    setDeliverySaved(false);
    setRemoveFeeOpen(false);
    setCancelOpen(false);
  } else {
    if (syncedFee !== incomingFee) {
      setSyncedFee(incomingFee);
      setFeeInput((current) => (current.trim() === savedFee ? incomingFee : current));
      setSavedFee(incomingFee);
      setDeliverySaved(false);
    }
    if (syncedDriverId !== incomingDriverId) {
      setSyncedDriverId(incomingDriverId);
      setDriverInput((current) => (current === savedDriverId ? incomingDriverId : current));
      setSavedDriverId(incomingDriverId);
      setDeliverySaved(false);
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
  const blockerFieldId = feeBlocksNextStep
    ? DETAIL_FEE_ID
    : driverBlocksNextStep
      ? DETAIL_DRIVER_ID
      : undefined;

  const activity = mergeOrderActivity(orderView.statusHistory, orderView.paymentHistory ?? []);
  const stepperSlots = buildOrderStepperSlots(status, orderView.statusHistory);

  const { handleOpenChange } = useDialogAction((nextOpen) => onOpenChange?.(nextOpen), {
    isBusy: busy,
  });

  const feeTrimmed = feeInput.trim();
  const feeDirty = feeTrimmed !== savedFee;
  const feeError =
    feeTrimmed !== '' && !isValidDeliveryFee(feeTrimmed) ? t('deliveryFeeInvalid') : undefined;
  const feeRemovalPending = feeDirty && feeTrimmed === '' && savedFee !== '';
  const driverDirty = driverInput !== savedDriverId;
  const deliverySaving = isFeeSaving || isDriverSaving;

  const changeStatus = (newStatus: OrderStatus): Promise<boolean> =>
    runChangeStatus(order.id, newStatus, t('errors.updateStatus'));

  const changePayment = (nextPaymentStatus: PaymentStatus, method: PaymentMethod | null) =>
    runChangePayment(order.id, nextPaymentStatus, method, t('errors.updatePayment'));

  const saveDeliveryFeeValue = async (value: string): Promise<boolean> => {
    const result = await runSaveDeliveryFee(order.id, value, t('errors.updateDeliveryFee'));
    if (!result) return false;
    setFeeInput(result.deliveryFee ?? '');
    setSavedFee(result.deliveryFee ?? '');
    return true;
  };

  const changeDriver = async (driverId: string): Promise<boolean> => {
    const ok = await runChangeDriver(order.id, driverId, t('errors.updateDriver'));
    if (ok) setSavedDriverId(driverId);
    return ok;
  };

  /**
   * One dirty-aware save for fee + driver: fee first, then driver. A fee
   * failure stops before the driver attempt; a driver failure keeps the
   * committed fee clean and leaves only the driver dirty for retry.
   */
  const handleSaveDeliveryDetails = async (forceFeeRemoval = false): Promise<void> => {
    if (busy || readOnly) return;
    if ((!feeDirty && !driverDirty) || feeError) return;

    if (feeRemovalPending && !forceFeeRemoval) {
      setRemoveFeeOpen(true);
      return;
    }

    if (feeDirty) {
      const feeSavedOk = await saveDeliveryFeeValue(feeTrimmed);
      if (!feeSavedOk) return;
    }
    if (driverDirty) {
      const driverSavedOk = await changeDriver(driverInput);
      if (!driverSavedOk) return;
    }
    setDeliverySaved(true);
  };

  const focusDeliveryField = (fieldId: string | undefined) => {
    if (!fieldId) return;
    document.getElementById(fieldId)?.focus();
  };

  const showDeliveryDriver = isDelivery && (readOnly || isTerminal);
  const showDeliverySetup = isDelivery && !isTerminal && !readOnly;

  return (
    <>
      <Dialog
        open={open}
        onOpenChange={handleOpenChange}
      >
        <DialogContent
          className="flex max-h-[90vh] flex-col gap-0 overflow-hidden p-0 sm:max-w-2xl max-sm:inset-0 max-sm:top-0 max-sm:left-0 max-sm:h-dvh max-sm:max-h-none max-sm:w-screen max-sm:max-w-none max-sm:translate-x-0 max-sm:translate-y-0 max-sm:rounded-none max-sm:border-0"
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            const focusId =
              initialFocus === 'fee'
                ? DETAIL_FEE_ID
                : initialFocus === 'driver'
                  ? DETAIL_DRIVER_ID
                  : 'order-details-title';
            const target =
              document.getElementById(focusId) ?? document.getElementById('order-details-title');
            target?.focus();
          }}
        >
          <DialogHeader className="shrink-0 border-b px-4 pt-4 pb-3 pr-14 sm:px-6 sm:pt-6 sm:pr-12">
            <div className="flex flex-wrap items-center gap-2">
              <DialogTitle
                id="order-details-title"
                tabIndex={-1}
                className="text-xl font-semibold tracking-tight focus-visible:outline-hidden"
              >
                {order.contactName || tOrders('unnamedCustomer')}
              </DialogTitle>
              <OrderStatusBadge status={status} />
            </div>
            <DialogDescription className="mt-1.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs">
              <span className="font-mono">#{order.id.slice(0, 8).toUpperCase()}</span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1">
                <Clock
                  className="size-3 text-muted-foreground"
                  aria-hidden="true"
                />
                <time
                  dateTime={new Date(order.createdAt).toISOString()}
                  className="font-mono"
                >
                  {formatDateTime(order.createdAt, { locale, month: 'short' })}
                </time>
              </span>
              {ageLabel && (
                <>
                  <span aria-hidden="true">·</span>
                  <span
                    aria-label={tOrders('elapsedAge', { age: ageLabel })}
                    className="font-mono"
                  >
                    {ageLabel}
                  </span>
                </>
              )}
              <span aria-hidden="true">·</span>
              <OrderTypeMeta orderType={order.orderType} />
              <span aria-hidden="true">·</span>
              <OrderSourceMeta source={order.source} />
            </DialogDescription>
            <OrderDetailsStepper slots={stepperSlots} />
          </DialogHeader>

          <div className="min-h-0 flex-1 overflow-y-auto pb-6 scroll-pb-8">
            <div className="grid sm:grid-cols-[minmax(0,1.18fr)_minmax(0,1fr)]">
              <OrderDetailsLedger
                order={order}
                feePendingActionable={showDeliverySetup}
                onFeePendingFocus={() => focusDeliveryField(DETAIL_FEE_ID)}
                items={items}
              />
              <div className="flex min-w-0 flex-col">
                <OrderDetailsHandoff
                  order={order}
                  isDelivery={isDelivery}
                  showDeliveryDriver={showDeliveryDriver}
                />
                {showDeliverySetup && (
                  <div className="max-sm:order-first">
                    <OrderDetailsDeliverySetup
                      order={order}
                      drivers={drivers}
                      feeBlocksNextStep={feeBlocksNextStep}
                      driverBlocksNextStep={driverBlocksNextStep}
                      showAttentionHints={!nextStatusBlockedReason}
                      saved={deliverySaved}
                      saving={deliverySaving}
                      onSave={() => void handleSaveDeliveryDetails(false)}
                      fee={{
                        input: feeInput,
                        error: feeError,
                        dirty: feeDirty,
                        onChange: (value) => {
                          setFeeInput(value);
                          setDeliverySaved(false);
                        },
                      }}
                      driver={{
                        value: driverInput,
                        dirty: driverDirty,
                        onChange: (driverId) => {
                          setDriverInput(driverId);
                          setDeliverySaved(false);
                        },
                      }}
                    />
                  </div>
                )}
                <OrderDetailsActivity
                  events={activity}
                  inRail
                />
              </div>
            </div>
          </div>

          {!readOnly && (
            <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t px-4 py-3 sm:px-6 sm:py-4">
              <div className="flex flex-wrap items-center gap-2">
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
                    <DropdownMenuContent align="start">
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
                  <>
                    <span className="text-xs text-muted-foreground">{t('markPaid')}</span>
                    {[PAYMENT_METHOD.CASH, PAYMENT_METHOD.TRANSFER].map((method) => (
                      <Button
                        key={method}
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={busy}
                        aria-label={t('markPaidWithMethod', {
                          method: tRow(`paymentMethod.${method}`),
                        })}
                        onClick={() => void changePayment(PAYMENT_STATUS.PAID, method)}
                      >
                        {tRow(`paymentMethod.${method}`)}
                      </Button>
                    ))}
                  </>
                )}
              </div>
              <div className="ml-auto flex items-center gap-2">
                {nextStatus && nextStatusBlockedReason && (
                  <p
                    id="order-next-blocked-reason"
                    role="status"
                    className="text-xs text-warning"
                  >
                    <button
                      type="button"
                      data-slot="inline-link"
                      onClick={() => focusDeliveryField(blockerFieldId)}
                      className="text-left underline decoration-dotted underline-offset-4"
                    >
                      {nextStatusBlockedReason}
                    </button>
                  </p>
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
                    <ArrowRight
                      className="size-3.5"
                      aria-hidden="true"
                    />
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
        onConfirm={() => changeStatus(ORDER_STATUS.CANCELLED)}
        cancelText={tOrders('cancelKeep')}
        confirmText={tRow('actions.cancelled')}
      />
      <ConfirmationDialog
        open={removeFeeOpen}
        onOpenChange={setRemoveFeeOpen}
        title={t('removeFeeTitle')}
        description={t('removeFeeDescription')}
        onConfirm={() => handleSaveDeliveryDetails(true)}
        cancelText={t('removeFeeCancel')}
        confirmText={t('removeFeeConfirm')}
      />
    </>
  );
}
