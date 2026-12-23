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
import {
  AlertTriangle,
  ArrowRight,
  Clock,
  Loader2,
  MoreHorizontal,
  ShoppingBag,
  Truck,
  Undo,
} from 'lucide-react';

import { formatDateTime } from '@/lib/dates';
import { isValidDeliveryFee } from '@/lib/money';
import { cn } from '@/lib/utils';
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
import { OrderSourceMeta } from '@/modules/orders/components/order-meta-badges';
import {
  canCancel,
  isTerminalStatus,
  mergeOrderActivity,
  toOrderDetailsData,
} from '@/modules/orders/helpers';
import { getNextStepBlockers, PREVIOUS_STATUS } from '@/modules/orders/requirements';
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
  const previousStatus = PREVIOUS_STATUS[status];
  const nextStatusLabel = nextStatus ? tRow(`actions.${nextStatus}`) : null;
  const nextStatusBlockedReason = feeBlocksNextStep
    ? t('deliveryFeeHint')
    : driverBlocksNextStep
      ? t('deliveryDriverHint')
      : undefined;
  const nextStatusBlockerLabel = feeBlocksNextStep
    ? t('deliveryFeeBlocker')
    : driverBlocksNextStep
      ? t('deliveryDriverBlocker')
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
          className="flex max-h-[90vh] flex-col gap-0 overflow-hidden bg-card p-0 sm:max-w-2xl max-sm:inset-0 max-sm:top-0 max-sm:left-0 max-sm:h-dvh max-sm:max-h-none max-sm:w-screen max-sm:max-w-none max-sm:translate-x-0 max-sm:translate-y-0 max-sm:rounded-none max-sm:border-0 data-[state=open]:animate-none data-[state=closed]:animate-none"
          overlayClassName="data-[state=open]:animate-none data-[state=closed]:animate-none"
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
          <DialogHeader className="shrink-0 gap-0 border-b px-4 pt-3.5 pb-2.5 sm:px-5 sm:pt-4 sm:pb-3">
            <div className="flex flex-wrap items-center gap-2 pr-8">
              <DialogTitle
                id="order-details-title"
                tabIndex={-1}
                className="text-lg leading-tight font-semibold tracking-tight focus-visible:outline-hidden"
              >
                {order.contactName || tOrders('unnamedCustomer')}
              </DialogTitle>
              <OrderStatusBadge status={status} />
            </div>
            <DialogDescription className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-2xs">
              <span className="font-mono text-2xs text-foreground/80">
                #{order.id.slice(0, 8).toUpperCase()}
              </span>
              <span
                aria-hidden="true"
                className="text-border"
              >
                ·
              </span>
              <span className="inline-flex items-center gap-1">
                <Clock
                  className="size-3 text-muted-foreground"
                  aria-hidden="true"
                />
                <time
                  dateTime={new Date(order.createdAt).toISOString()}
                  className="font-mono text-2xs"
                >
                  {formatDateTime(order.createdAt, { locale, month: 'short' })}
                </time>
              </span>
              {ageLabel && (
                <>
                  <span
                    aria-hidden="true"
                    className="text-border"
                  >
                    ·
                  </span>
                  <span
                    aria-label={tOrders('elapsedAge', { age: ageLabel })}
                    className="font-mono text-2xs text-foreground/80"
                  >
                    {ageLabel}
                  </span>
                </>
              )}
              <span
                aria-hidden="true"
                className="text-border"
              >
                ·
              </span>
              <span className="inline-flex items-center gap-1">
                {isDelivery ? (
                  <Truck
                    className="size-3 shrink-0"
                    aria-hidden="true"
                  />
                ) : (
                  <ShoppingBag
                    className="size-3 shrink-0"
                    aria-hidden="true"
                  />
                )}
                {tRow(`type.${order.orderType}`)}
              </span>
              <span
                aria-hidden="true"
                className="text-border"
              >
                ·
              </span>
              <OrderSourceMeta
                source={order.source}
                className="text-2xs"
              />
            </DialogDescription>
            <OrderDetailsStepper slots={stepperSlots} />
          </DialogHeader>

          <div className="min-h-0 flex-1 overflow-y-auto scroll-pb-8">
            <div className="grid sm:grid-cols-[minmax(0,1.18fr)_minmax(0,1fr)]">
              <OrderDetailsLedger
                order={order}
                feePendingActionable={showDeliverySetup}
                onFeePendingFocus={() => focusDeliveryField(DETAIL_FEE_ID)}
                items={items}
              />
              <aside className="flex min-w-0 flex-col gap-3.5 border-t border-border bg-muted/35 px-4 pt-3 pb-3.5 sm:border-t-0 sm:border-l sm:px-4 sm:pt-3.5 sm:pb-4">
                <div
                  className={cn(
                    'min-w-0',
                    showDeliverySetup && 'max-sm:border-t max-sm:border-border/75 max-sm:pt-3.5'
                  )}
                >
                  <OrderDetailsHandoff
                    order={order}
                    isDelivery={isDelivery}
                    showDeliveryDriver={showDeliveryDriver}
                  />
                </div>
                {showDeliverySetup && (
                  <div className="min-w-0 border-t border-border/75 pt-3.5 max-sm:order-first max-sm:border-t-0 max-sm:pt-0">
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
              </aside>
            </div>

            <OrderDetailsActivity events={activity} />
          </div>

          {!readOnly && (
            <div className="flex shrink-0 flex-wrap items-center justify-between gap-x-3 gap-y-2 border-t px-3.5 py-2.5 sm:pr-4 sm:pl-5">
              <div className="flex flex-wrap items-center gap-1.5 max-sm:w-full max-sm:justify-between">
                {canCancel(status) && (
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        aria-label={t('moreActions')}
                        disabled={busy}
                        className="text-muted-foreground hover:text-foreground"
                      >
                        <MoreHorizontal
                          className="size-4"
                          aria-hidden="true"
                        />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent
                      align="start"
                      className="min-w-44 data-[state=open]:animate-none data-[state=closed]:animate-none"
                    >
                      {previousStatus && (
                        <DropdownMenuItem
                          className="text-xs transition-none [&>svg]:size-3.5"
                          disabled={busy}
                          onSelect={() => void changeStatus(previousStatus)}
                        >
                          <Undo
                            className="size-3.5"
                            aria-hidden="true"
                          />
                          {tOrders('moveBack')}
                        </DropdownMenuItem>
                      )}
                      <DropdownMenuItem
                        className="text-xs text-destructive transition-none hover:bg-destructive/10 focus:bg-destructive/10 focus:text-destructive"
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
                    className="bg-card px-2.5 text-2xs"
                    onClick={() => void changePayment(PAYMENT_STATUS.UNPAID, null)}
                    disabled={busy}
                  >
                    {t('markUnpaid')}
                  </Button>
                ) : (
                  <>
                    <span className="mr-0.5 text-2xs text-muted-foreground">{t('markPaid')}</span>
                    {[PAYMENT_METHOD.CASH, PAYMENT_METHOD.TRANSFER].map((method) => (
                      <Button
                        key={method}
                        type="button"
                        variant="outline"
                        size="sm"
                        className="bg-card px-2.5 text-2xs"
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
              <div className="ml-auto flex items-center gap-1.5 max-sm:ml-0 max-sm:w-full max-sm:justify-between">
                {nextStatus && nextStatusBlockedReason && (
                  <p
                    id="order-next-blocked-reason"
                    role="status"
                    className="max-w-56 text-2xs leading-tight font-medium text-warning"
                  >
                    <button
                      type="button"
                      data-slot="inline-link"
                      onClick={() => focusDeliveryField(blockerFieldId)}
                      className="inline-flex items-center gap-1 rounded-sm px-1 py-0.5 text-left hover:bg-warning/10"
                    >
                      <AlertTriangle
                        className="size-3.5 shrink-0"
                        aria-hidden="true"
                      />
                      {nextStatusBlockerLabel}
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
                    className="gap-1.5 px-3.5 text-2xs font-semibold max-sm:flex-1 [&_svg]:size-3.5"
                  >
                    {isUpdating && (
                      <Loader2
                        className="animate-spin"
                        aria-hidden="true"
                      />
                    )}
                    {nextStatusLabel}
                    <ArrowRight aria-hidden="true" />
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
