'use client';

import type { DeliveryDriverOption } from '@/modules/orders/queries';
import type {
  DashboardOrderView,
  OrderDetailsPatch,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
} from '@/modules/orders/types';

import { useEffect, useRef, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import {
  AlertTriangle,
  ArrowRight,
  Clock,
  Loader2,
  MoreHorizontal,
  ShoppingBag,
  TriangleAlert,
  Truck,
  Undo,
} from 'lucide-react';

import { formatDateTime } from '@/lib/dates';
import { formatMoney, isValidDeliveryFee } from '@/lib/money';
import { cn } from '@/lib/utils';
import { Badge } from '@/modules/core/ui/badge';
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
import { ToastAction } from '@/modules/core/ui/toast';
import { toast } from '@/modules/core/hooks/use-toast';
import { OrderDetailsActivity } from '@/modules/orders/components/order-details-activity';
import { OrderDetailsCopyButton } from '@/modules/orders/components/order-details-copy-button';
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
import { ORDER_STATUS, ORDER_TYPE, PAYMENT_METHOD, PAYMENT_STATUS } from '@/modules/orders/types';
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
  ageStale?: boolean;
  initialFocus?: 'fee' | 'driver';
}

const PAYMENT_METHODS = [PAYMENT_METHOD.CASH, PAYMENT_METHOD.TRANSFER] as const;

export function OrderDetailsDialog({
  view,
  mode,
  drivers = [],
  onUpdated,
  open,
  onOpenChange,
  ageLabel,
  ageStale = false,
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
  const [dirtyDismissOpen, setDirtyDismissOpen] = useState(false);
  const [paymentConfirmMethod, setPaymentConfirmMethod] = useState<PaymentMethod | null>(null);
  const [localPayment, setLocalPayment] = useState<{
    status: PaymentStatus;
    method: PaymentMethod | null;
  } | null>(null);
  const [recentPaymentMethod, setRecentPaymentMethod] = useState<PaymentMethod | null>(null);
  const [announcement, setAnnouncement] = useState('');
  const closeAfterSaveRef = useRef(false);

  useEffect(() => {
    closeAfterSaveRef.current = false;
  }, [order.id]);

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
    setDirtyDismissOpen(false);
    setPaymentConfirmMethod(null);
    setLocalPayment(null);
    setRecentPaymentMethod(null);
    setAnnouncement('');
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
    ? t('deliveryFeeBlocker')
    : driverBlocksNextStep
      ? t('deliveryDriverBlocker')
      : undefined;
  const nextStatusBlockerAction = feeBlocksNextStep
    ? t('setFee')
    : driverBlocksNextStep
      ? t('assignDriver')
      : undefined;
  const blockerFieldId = feeBlocksNextStep
    ? DETAIL_FEE_ID
    : driverBlocksNextStep
      ? DETAIL_DRIVER_ID
      : undefined;

  const activity = mergeOrderActivity(orderView.statusHistory, orderView.paymentHistory ?? []);
  const stepperSlots = buildOrderStepperSlots(status, orderView.statusHistory);

  const feeTrimmed = feeInput.trim();
  const feeDirty = feeTrimmed !== savedFee;
  const feeError =
    feeTrimmed !== '' && !isValidDeliveryFee(feeTrimmed) ? t('deliveryFeeInvalid') : undefined;
  const feeRemovalPending = feeDirty && feeTrimmed === '' && savedFee !== '';
  const driverDirty = driverInput !== savedDriverId;
  const deliverySaving = isFeeSaving || isDriverSaving;
  const showDeliveryDriver = isDelivery && (order.deliveredBy !== null || readOnly || isTerminal);
  const showDeliverySetup = isDelivery && !isTerminal && !readOnly;
  const deliveryDirty = showDeliverySetup && (feeDirty || driverDirty);

  const effectivePaymentStatus = localPayment?.status ?? paymentStatus;
  const effectivePaymentMethod = localPayment ? localPayment.method : order.paymentMethod;
  const ledgerOrder = {
    ...order,
    paymentStatus: effectivePaymentStatus,
    paymentMethod: effectivePaymentMethod,
  };
  const showPaymentBand = effectivePaymentStatus !== PAYMENT_STATUS.PAID;
  const shortId = order.id.slice(0, 8).toUpperCase();
  const showStale = Boolean(ageStale && ageLabel) && !isTerminal;

  const { handleOpenChange: guardOpenChange } = useDialogAction(
    (nextOpen) => onOpenChange?.(nextOpen),
    { isBusy: busy }
  );

  const handleOpenChange = (nextOpen: boolean): boolean => {
    if (!nextOpen && deliveryDirty) {
      if (busy) return false;
      setDirtyDismissOpen(true);
      return false;
    }
    return guardOpenChange(nextOpen);
  };

  const changeStatus = async (newStatus: OrderStatus): Promise<boolean> => {
    const ok = await runChangeStatus(order.id, newStatus, t('errors.updateStatus'));
    if (!ok) return false;
    const message = tOrders('statusUpdated', {
      name: order.contactName || tOrders('unnamedCustomer'),
      status: tRow(`status.${newStatus}`),
    });
    setAnnouncement(message);
    const undoStatus = PREVIOUS_STATUS[newStatus];
    if (undoStatus) {
      toast({
        title: message,
        action: (
          <ToastAction
            altText={t('undo')}
            onClick={() => {
              void runChangeStatus(order.id, undoStatus, t('errors.updateStatus'));
            }}
          >
            {t('undo')}
          </ToastAction>
        ),
      });
    } else {
      toast({ title: message });
    }
    return true;
  };

  const changePayment = async (
    nextPaymentStatus: PaymentStatus,
    method: PaymentMethod | null
  ): Promise<boolean> => {
    const ok = await runChangePayment(
      order.id,
      nextPaymentStatus,
      method,
      t('errors.updatePayment')
    );
    if (!ok) return false;
    setLocalPayment({
      status: nextPaymentStatus,
      method: nextPaymentStatus === PAYMENT_STATUS.PAID ? method : null,
    });
    return true;
  };

  const undoPayment = async () => {
    const ok = await changePayment(PAYMENT_STATUS.UNPAID, null);
    if (!ok) return;
    setRecentPaymentMethod(null);
    setAnnouncement(t('paymentUndoneAnnouncement'));
  };

  const handleConfirmPayment = async (): Promise<boolean> => {
    if (!paymentConfirmMethod) return false;
    const method = paymentConfirmMethod;
    const ok = await changePayment(PAYMENT_STATUS.PAID, method);
    if (!ok) return false;
    setRecentPaymentMethod(method);
    const totalLabel = formatMoney(order.total, { locale });
    const methodLabel = tRow(`paymentMethod.${method}`);
    const message = t('paymentRecordedAnnouncement', {
      total: totalLabel,
      method: methodLabel,
    });
    setAnnouncement(message);
    toast({
      title: message,
      action: (
        <ToastAction
          altText={t('undo')}
          onClick={() => {
            void undoPayment();
          }}
        >
          {t('undo')}
        </ToastAction>
      ),
    });
    return true;
  };

  const handleMarkUnpaid = async () => {
    const ok = await changePayment(PAYMENT_STATUS.UNPAID, null);
    if (!ok) return;
    setRecentPaymentMethod(null);
    setAnnouncement(t('paymentUndoneAnnouncement'));
  };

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
  const handleSaveDeliveryDetails = async (forceFeeRemoval = false): Promise<boolean> => {
    if (busy || readOnly) return false;
    if ((!feeDirty && !driverDirty) || feeError) return false;

    if (feeRemovalPending && !forceFeeRemoval) {
      setRemoveFeeOpen(true);
      return false;
    }

    if (feeDirty) {
      const feeSavedOk = await saveDeliveryFeeValue(feeTrimmed);
      if (!feeSavedOk) {
        closeAfterSaveRef.current = false;
        return false;
      }
    }
    if (driverDirty) {
      const driverSavedOk = await changeDriver(driverInput);
      if (!driverSavedOk) {
        closeAfterSaveRef.current = false;
        return false;
      }
    }
    setDeliverySaved(true);
    if (closeAfterSaveRef.current) {
      closeAfterSaveRef.current = false;
      guardOpenChange(false);
    }
    return true;
  };

  const revertDeliveryDetails = () => {
    setFeeInput(savedFee);
    setDriverInput(savedDriverId);
    setDeliverySaved(false);
  };

  const discardDirtyAndClose = () => {
    revertDeliveryDetails();
    closeAfterSaveRef.current = false;
    setDirtyDismissOpen(false);
    guardOpenChange(false);
  };

  const saveDirtyAndClose = async () => {
    closeAfterSaveRef.current = true;
    setDirtyDismissOpen(false);
    const saved = await handleSaveDeliveryDetails(false);
    if (!saved && !feeRemovalPending) closeAfterSaveRef.current = false;
  };

  const focusDeliveryField = (fieldId: string | undefined) => {
    if (!fieldId) return;
    document.getElementById(fieldId)?.focus();
  };

  return (
    <>
      <Dialog
        open={open}
        onOpenChange={handleOpenChange}
      >
        <DialogContent
          busy={busy}
          disableMotion
          className="flex max-h-[90vh] flex-col gap-0 overflow-hidden bg-card p-0 sm:max-w-2xl max-sm:inset-0 max-sm:top-0 max-sm:left-0 max-sm:h-dvh max-sm:max-h-none max-sm:w-screen max-sm:max-w-none max-sm:translate-x-0 max-sm:translate-y-0 max-sm:rounded-none max-sm:border-0"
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
                className="text-xl leading-tight font-bold tracking-tight focus-visible:outline-hidden"
              >
                {order.contactName || tOrders('unnamedCustomer')}
              </DialogTitle>
              <OrderStatusBadge status={status} />
              {showStale && ageLabel && (
                <Badge
                  variant="destructive"
                  className="gap-1"
                >
                  <TriangleAlert aria-hidden="true" />
                  {tOrders('waitingOverdue', { age: ageLabel })}
                </Badge>
              )}
            </div>
            <DialogDescription className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
              <span className="inline-flex items-center gap-0.5">
                <span className="font-mono text-xs text-foreground/80">#{shortId}</span>
                <OrderDetailsCopyButton
                  value={shortId}
                  label={t('copyOrderId')}
                />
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
                  className="font-mono text-xs"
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
                    className="font-mono text-xs text-foreground/80"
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
                className="text-xs"
              />
            </DialogDescription>
            <OrderDetailsStepper slots={stepperSlots} />
          </DialogHeader>

          {readOnly && (
            <div className="shrink-0 border-b border-border bg-muted/45 px-4 py-2 text-xs text-muted-foreground sm:px-5">
              {t('readOnlyBanner')}
            </div>
          )}

          <p
            role="status"
            aria-live="polite"
            aria-atomic="true"
            className="sr-only"
          >
            {announcement}
          </p>

          <div className="min-h-0 flex-1 overflow-y-auto scroll-pb-8">
            <div className="grid sm:grid-cols-[minmax(0,1.18fr)_minmax(0,1fr)]">
              <OrderDetailsLedger
                order={ledgerOrder}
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
                      onRevert={revertDeliveryDetails}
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

          {!readOnly && nextStatus && blocked && (
            <div
              id="order-next-blocked-reason"
              role="status"
              className="flex shrink-0 flex-wrap items-center justify-between gap-x-3 gap-y-1 border-t border-destructive/25 bg-destructive/10 px-4 py-2 text-xs text-destructive sm:px-5"
            >
              <span className="flex items-center gap-1.5 font-medium">
                <AlertTriangle
                  className="size-3.5 shrink-0"
                  aria-hidden="true"
                />
                {nextStatusBlockedReason}
              </span>
              <button
                type="button"
                data-slot="inline-link"
                onClick={() => focusDeliveryField(blockerFieldId)}
                className="inline-flex items-center gap-1 rounded-sm px-1 py-0.5 font-semibold underline underline-offset-2 hover:bg-destructive/10"
              >
                {nextStatusBlockerAction}
              </button>
            </div>
          )}

          {!readOnly && (
            <footer className="shrink-0 border-t">
              {showPaymentBand && (
                <div className="flex items-center gap-2 border-b border-border/70 px-3.5 py-2 sm:px-5">
                  <div className="flex min-w-0 flex-1 items-center justify-center gap-1.5 min-[560px]:flex-none min-[560px]:justify-start">
                    {PAYMENT_METHODS.map((method) => (
                      <Button
                        key={method}
                        type="button"
                        variant="outline"
                        size="sm"
                        className="bg-card px-2.5 text-xs"
                        disabled={busy}
                        aria-label={t('recordPaymentWithMethod', {
                          method: tRow(`paymentMethod.${method}`),
                        })}
                        onClick={() => setPaymentConfirmMethod(method)}
                      >
                        {tRow(`paymentMethod.${method}`)}
                      </Button>
                    ))}
                  </div>
                  <span className="shrink-0 text-xs text-muted-foreground">
                    {t('recordPayment')}
                  </span>
                </div>
              )}
              <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 px-3.5 py-2.5 sm:pr-4 sm:pl-5">
                <div className="flex flex-wrap items-center gap-1.5 max-sm:w-full max-sm:justify-between">
                  {(canCancel(status) || effectivePaymentStatus === PAYMENT_STATUS.PAID) && (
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
                        disableMotion
                        className="min-w-44"
                      >
                        {effectivePaymentStatus === PAYMENT_STATUS.PAID && (
                          <DropdownMenuItem
                            className="text-xs transition-none [&>svg]:size-3.5"
                            disabled={busy}
                            onSelect={() => void handleMarkUnpaid()}
                          >
                            {t('markUnpaid')}
                          </DropdownMenuItem>
                        )}
                        {canCancel(status) && (
                          <DropdownMenuItem
                            className="text-xs text-destructive transition-none hover:bg-destructive/10 focus:bg-destructive/10 focus:text-destructive"
                            disabled={busy}
                            onSelect={() => setCancelOpen(true)}
                          >
                            {tRow('actions.cancelled')}
                          </DropdownMenuItem>
                        )}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  )}
                  {previousStatus && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => void changeStatus(previousStatus)}
                      disabled={busy}
                      className="gap-1.5 px-2 text-xs font-medium text-muted-foreground hover:text-foreground [&_svg]:size-3.5"
                    >
                      <Undo
                        className="size-3.5"
                        aria-hidden="true"
                      />
                      {tOrders('moveBack')}
                    </Button>
                  )}
                  {recentPaymentMethod && (
                    <Badge
                      variant="success"
                      className="gap-1.5"
                    >
                      <span
                        aria-hidden="true"
                        className="size-1.5 shrink-0 rounded-full bg-success"
                      />
                      {t('paidByJustNow', {
                        method: tRow(`paymentMethod.${recentPaymentMethod}`),
                      })}
                    </Badge>
                  )}
                </div>
                <div className="ml-auto flex items-center gap-1.5 max-sm:ml-0 max-sm:w-full">
                  {nextStatus && (
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => void changeStatus(nextStatus)}
                      disabled={busy || blocked}
                      aria-describedby={
                        nextStatusBlockedReason ? 'order-next-blocked-reason' : undefined
                      }
                      className="gap-1.5 px-3.5 text-xs font-semibold max-sm:flex-1 [&_svg]:size-3.5"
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
            </footer>
          )}

          {readOnly && (
            <footer className="flex shrink-0 items-center justify-end border-t px-3.5 py-2.5 sm:pr-4 sm:pl-5">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="bg-card px-2.5 text-xs"
                onClick={() => onOpenChange?.(false)}
              >
                {t('backToHistory')}
              </Button>
            </footer>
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
        confirmVariant="destructive"
      />
      <ConfirmationDialog
        open={removeFeeOpen}
        onOpenChange={(nextOpen) => {
          setRemoveFeeOpen(nextOpen);
          if (!nextOpen) closeAfterSaveRef.current = false;
        }}
        title={t('removeFeeTitle')}
        description={t('removeFeeDescription')}
        onConfirm={() => handleSaveDeliveryDetails(true)}
        cancelText={t('removeFeeCancel')}
        confirmText={t('removeFeeConfirm')}
      />
      <ConfirmationDialog
        open={paymentConfirmMethod !== null}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) setPaymentConfirmMethod(null);
        }}
        title={
          paymentConfirmMethod
            ? t('paymentConfirmTitle', {
                total: formatMoney(order.total, { locale }),
                method: tRow(`paymentMethod.${paymentConfirmMethod}`),
              })
            : ''
        }
        description={t('paymentConfirmDescription')}
        onConfirm={handleConfirmPayment}
        cancelText={t('paymentCancel')}
        confirmText={t('paymentConfirmAction')}
        confirmVariant="default"
      />
      <Dialog
        open={dirtyDismissOpen}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) setDirtyDismissOpen(false);
        }}
      >
        <DialogContent busy={deliverySaving}>
          <DialogHeader>
            <DialogTitle>{t('dirtyDismissTitle')}</DialogTitle>
            <DialogDescription>{t('dirtyDismissDescription')}</DialogDescription>
          </DialogHeader>
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={discardDirtyAndClose}
              disabled={deliverySaving}
            >
              {t('discard')}
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={() => void saveDirtyAndClose()}
              disabled={deliverySaving || Boolean(feeError)}
            >
              {t('saveAndClose')}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
