'use client';

import type { DeliveryFeeBreakdown } from '@/modules/orders/helpers';
import type { DeliveryDriverOption } from '@/modules/orders/queries';
import type { DashboardOrderView, OrderDetailsPatch } from '@/modules/orders/types';

import { memo, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { ArrowRight, Check, Clock, Eye, Loader2, MoreHorizontal, X } from 'lucide-react';

import { formatTime } from '@/lib/dates';
import { formatMoney } from '@/lib/money';
import { cn } from '@/lib/utils';
import { Button } from '@/modules/core/ui/button';
import { ConfirmationDialog } from '@/modules/core/ui/confirmation-dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/modules/core/ui/dropdown-menu';
import { OrderDetailsDialog } from '@/modules/orders/components/order-details-dialog';
import { OrderStatusBadge } from '@/modules/orders/components/order-status-badge';
import { OrderSourceMeta, OrderTypeMeta } from '@/modules/orders/components/order-meta-badges';
import { canCancel, getDeliveryFeeBreakdown } from '@/modules/orders/helpers';
import { getNextStepBlockers } from '@/modules/orders/requirements';
import { ORDER_STATUS, PAYMENT_STATUS } from '@/modules/orders/types';
import { useOrderMutations } from '@/modules/orders/use-order-mutations';

type DetailsIntent = 'fee' | 'driver' | null;

interface Props {
  view: DashboardOrderView;
  drivers?: DeliveryDriverOption[];
  layout?: 'grid' | 'list';
  onUpdated: (id: string, patch: OrderDetailsPatch) => void;
  ageLabel?: string;
  ageStale?: boolean;
  showStatus?: boolean;
  detailsOpen: boolean;
  onDetailsOpenChange: (orderId: string, open: boolean) => void;
}

const MAX_VISIBLE_ITEMS = 3;
const CARD_FOCUS_CLASS =
  'outline-none focus-visible:outline-[2px] focus-visible:outline-offset-2 focus-visible:outline-solid focus-visible:outline-ring';

/**
 * Ticket-stub notches centered on the tear line. The pseudo fill matches the
 * board canvas (muted/30 over the app panel) so the notch reads as a cutout.
 */
const HORIZONTAL_TEAR_NOTCHES =
  "before:pointer-events-none before:absolute before:left-[-7px] before:top-[-6px] before:size-3 before:rounded-full before:border before:border-border before:bg-muted/30 before:content-[''] before:[clip-path:inset(0_0_0_50%)] after:pointer-events-none after:absolute after:right-[-7px] after:top-[-6px] after:size-3 after:rounded-full after:border after:border-border after:bg-muted/30 after:content-[''] after:[clip-path:inset(0_50%_0_0)]";

const VERTICAL_TEAR_NOTCHES_XL =
  'xl:before:left-[-6px] xl:before:top-[-7px] xl:before:[clip-path:inset(50%_0_0_0)] xl:after:bottom-[-7px] xl:after:left-[-6px] xl:after:right-auto xl:after:top-auto xl:after:[clip-path:inset(0_0_50%_0)]';

function OrderCardMoney({
  order,
  breakdown,
  centerOnDesktop = false,
}: {
  order: DashboardOrderView['order'];
  breakdown: DeliveryFeeBreakdown;
  centerOnDesktop?: boolean;
}) {
  const tRow = useTranslations('Features.dashboard.table.row');
  const tStatus = useTranslations('Features.dashboard.table.row.paymentStatus');
  const tMethod = useTranslations('Features.dashboard.table.row.paymentMethod');
  const locale = useLocale();

  const { showDelivery, feePending: isPending } = breakdown;
  let totalLabel = tRow('total');
  if (isPending) {
    totalLabel = tRow('totalExclDelivery');
  } else if (showDelivery && order.deliveryFee !== null) {
    totalLabel = tRow('totalInclDelivery', {
      fee: formatMoney(order.deliveryFee, { locale }),
    });
  }

  const isPaid = order.paymentStatus === PAYMENT_STATUS.PAID;
  const paymentLabel =
    isPaid && order.paymentMethod
      ? `${tStatus(order.paymentStatus)} · ${tMethod(order.paymentMethod)}`
      : tStatus(order.paymentStatus);

  return (
    <div
      data-slot="order-card-money"
      className={cn('flex min-w-0 flex-col', centerOnDesktop && 'xl:items-center')}
    >
      <p
        className={cn(
          'whitespace-nowrap text-[11px] leading-[1.3]',
          isPending ? 'font-semibold text-warning' : 'text-muted-foreground'
        )}
      >
        {totalLabel}
      </p>
      <p className="mt-px whitespace-nowrap font-mono text-[22px] font-semibold leading-[1.15] tracking-[-0.02em] tabular-nums">
        {formatMoney(order.total, { locale })}
      </p>
      {isPaid ? (
        <p className="mt-1 flex w-fit items-center gap-1 whitespace-nowrap text-[11.5px] leading-[1.3] text-muted-foreground">
          <Check
            className="size-3 shrink-0 text-success"
            strokeWidth={2.4}
            aria-hidden="true"
          />
          {paymentLabel}
        </p>
      ) : (
        <p className="mt-1 flex w-fit items-center gap-1 whitespace-nowrap text-[11.5px] font-semibold leading-[1.3] text-warning">
          <span
            aria-hidden="true"
            className="size-1.5 shrink-0 rounded-full bg-warning"
          />
          {paymentLabel}
        </p>
      )}
    </div>
  );
}

export const OrderCard = memo(function OrderCard({
  view,
  drivers = [],
  layout = 'grid',
  onUpdated,
  ageLabel,
  ageStale = false,
  showStatus = true,
  detailsOpen,
  onDetailsOpenChange,
}: Props) {
  const { order, items } = view;
  const t = useTranslations('Features.dashboard.orders');
  const tRow = useTranslations('Features.dashboard.table.row');
  const locale = useLocale();
  const [confirmAction, setConfirmAction] = useState<'cancel' | 'complete' | null>(null);
  const [detailsIntent, setDetailsIntent] = useState<DetailsIntent>(null);
  const [detailsWasOpen, setDetailsWasOpen] = useState(detailsOpen);
  const { isUpdating, changeStatus } = useOrderMutations({ onUpdated });

  // Clear a card-triggered focus intent if the parent closes details externally.
  if (detailsWasOpen !== detailsOpen) {
    setDetailsWasOpen(detailsOpen);
    if (!detailsOpen && detailsIntent !== null) {
      setDetailsIntent(null);
    }
  }

  const openDetails = (intent: DetailsIntent = null) => {
    setDetailsIntent(intent);
    onDetailsOpenChange(order.id, true);
  };

  const setDetailsOpen = (open: boolean) => {
    if (!open) setDetailsIntent(null);
    onDetailsOpenChange(order.id, open);
  };

  const status = order.status;
  const { nextStatus, feeBlocksNextStep, driverBlocksNextStep } = getNextStepBlockers(order);
  const isList = layout === 'list';
  const deliveryFeeBreakdown = getDeliveryFeeBreakdown(order);

  const quickChange = (newStatus: typeof order.status): Promise<boolean> =>
    changeStatus(order.id, newStatus, t('updateFailed'));

  const getNextAction = () => {
    if (feeBlocksNextStep) {
      return { label: tRow('actions.addDeliveryFee'), onClick: () => openDetails('fee') };
    }
    if (driverBlocksNextStep) {
      return { label: tRow('actions.assignDriver'), onClick: () => openDetails('driver') };
    }
    if (!nextStatus) return null;
    if (nextStatus === ORDER_STATUS.COMPLETED) {
      return { label: tRow(`actions.${nextStatus}`), onClick: () => setConfirmAction('complete') };
    }
    return { label: tRow(`actions.${nextStatus}`), onClick: () => void quickChange(nextStatus) };
  };
  const nextAction = getNextAction();

  const customerName = order.contactName ? order.contactName : t('unnamedCustomer');
  const visibleItems = items.slice(0, MAX_VISIBLE_ITEMS);
  const hiddenItemsCount = items.length - visibleItems.length;

  const statusMeta = showStatus ? (
    <OrderStatusBadge status={status} />
  ) : ageLabel ? (
    <span
      className={cn(
        'inline-flex shrink-0 items-center gap-1 whitespace-nowrap pt-0.5 font-mono text-xs font-medium leading-[1.3]',
        ageStale ? 'text-warning' : 'text-muted-foreground',
        isList && 'xl:pt-0'
      )}
      aria-label={t('elapsedAge', { age: ageLabel })}
    >
      <Clock
        className="size-3"
        strokeWidth={2.2}
        aria-hidden="true"
      />
      {ageLabel}
    </span>
  ) : null;

  const statusNode =
    statusMeta &&
    (isList ? (
      <span className="inline-flex shrink-0 xl:absolute xl:right-0 xl:top-3 xl:flex xl:w-64 xl:justify-center">
        {statusMeta}
      </span>
    ) : (
      statusMeta
    ));

  const header = (
    <div
      className={cn(
        'min-w-0',
        isList &&
          'xl:flex xl:min-h-0 xl:flex-col xl:items-center xl:justify-center xl:px-4 xl:py-3 xl:text-center'
      )}
    >
      <div className="flex max-w-full items-start justify-between gap-2.5">
        <h2
          className="max-w-full truncate text-base font-semibold leading-tight tracking-[-0.01em]"
          title={order.contactName || undefined}
        >
          {customerName}
        </h2>
        {statusNode}
      </div>
      <p
        className={cn(
          'mt-[5px] flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs leading-none text-muted-foreground',
          isList && 'xl:justify-center'
        )}
      >
        <OrderTypeMeta
          orderType={order.orderType}
          className="h-4 gap-[3px] font-medium leading-none text-foreground/85"
        />
        <span
          aria-hidden="true"
          className="size-0.5 shrink-0 rounded-full bg-muted-foreground/55"
        />
        <OrderSourceMeta
          source={order.source}
          className="h-4 gap-[3px] font-medium leading-none"
        />
        <span
          aria-hidden="true"
          className="size-0.5 shrink-0 rounded-full bg-muted-foreground/55"
        />
        <time
          dateTime={new Date(order.createdAt).toISOString()}
          className="inline-flex h-4 items-center whitespace-nowrap font-mono text-xs font-medium leading-none text-muted-foreground"
        >
          {formatTime(order.createdAt, { locale })}
        </time>
      </p>
    </div>
  );

  const body = (
    <div
      className={cn(
        'mt-3 flex h-[10.625rem] flex-col overflow-hidden border-t border-border/65 pt-3 pb-3',
        isList && 'xl:my-3 xl:h-[9.0625rem] xl:border-t-0 xl:px-3 xl:py-0'
      )}
    >
      <ul className="flex flex-col gap-1">
        {visibleItems.map((item) => (
          <li
            key={item.id}
            className="grid grid-cols-[1.625rem_minmax(0,1fr)] items-baseline gap-1 text-[13px] leading-[1.45] text-foreground"
          >
            <span className="whitespace-nowrap font-mono text-xs font-medium text-muted-foreground">
              {item.quantity}
              <span className="text-muted-foreground/55">×</span>
            </span>
            <span
              className="min-w-0 truncate"
              title={item.name}
            >
              {item.name}
            </span>
          </li>
        ))}
      </ul>
      {hiddenItemsCount > 0 && (
        <p className="mt-1 pl-[1.875rem] text-xs leading-[1.4] text-muted-foreground">
          {t('moreItems', { count: hiddenItemsCount })}
        </p>
      )}
      {order.notes && (
        <p
          className="mt-auto grid grid-cols-[auto_minmax(0,1fr)] items-baseline gap-x-1.5 rounded-r-sm border-l-2 border-warning/90 bg-warning/[14%] px-2 py-1.5 text-xs leading-[1.45] text-foreground dark:border-warning/70 dark:bg-warning/[7%]"
          title={order.notes}
        >
          <span className="text-[10px] font-semibold uppercase leading-[1.5] tracking-[0.05em] text-warning">
            {t('noteLabel')}
          </span>
          <span className="line-clamp-2 min-w-0">{order.notes}</span>
        </p>
      )}
    </div>
  );

  const actions = (
    <div
      className={cn(
        'ml-auto flex shrink-0 items-center gap-0.5',
        isList && 'xl:ml-0 xl:justify-center'
      )}
    >
      {nextAction && (
        <Button
          type="button"
          variant="advance"
          size="card-action"
          disabled={isUpdating}
          onClick={nextAction.onClick}
        >
          {isUpdating ? (
            <Loader2
              className="size-3 animate-spin"
              aria-hidden="true"
            />
          ) : (
            <ArrowRight aria-hidden="true" />
          )}
          {nextAction.label}
        </Button>
      )}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            size="icon-compact"
            className="text-muted-foreground hover:text-foreground"
            aria-label={t('orderActionsFor', { name: customerName })}
          >
            <MoreHorizontal aria-hidden="true" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onSelect={() => openDetails()}>
            <Eye
              className="size-4"
              aria-hidden="true"
            />
            {tRow('viewDetails')}
          </DropdownMenuItem>
          {canCancel(status) && (
            <DropdownMenuItem
              className="text-destructive focus:text-destructive"
              disabled={isUpdating}
              onSelect={() => setConfirmAction('cancel')}
            >
              <X
                className="size-4"
                aria-hidden="true"
              />
              {tRow('actions.cancelled')}
            </DropdownMenuItem>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );

  const footer = (
    <footer
      data-slot="order-footer"
      className={cn(
        'relative -mx-4 flex flex-wrap items-end justify-between gap-x-2.5 gap-y-2 border-t border-dashed border-border px-4 pt-2.5',
        HORIZONTAL_TEAR_NOTCHES,
        isList &&
          cn(
            'xl:mx-0 xl:my-0 xl:flex-nowrap xl:flex-col xl:items-center xl:justify-end xl:gap-2 xl:border-t-0 xl:border-l xl:border-dashed xl:border-border xl:py-3 xl:pl-[0.9375rem] xl:pr-4',
            VERTICAL_TEAR_NOTCHES_XL
          )
      )}
    >
      <OrderCardMoney
        order={order}
        breakdown={deliveryFeeBreakdown}
        centerOnDesktop={isList}
      />
      {actions}
    </footer>
  );

  const dialog = detailsOpen && (
    <OrderDetailsDialog
      open={detailsOpen}
      onOpenChange={setDetailsOpen}
      view={view}
      mode="manage"
      drivers={drivers}
      ageLabel={ageLabel}
      initialFocus={
        detailsIntent === 'fee' ? 'fee' : detailsIntent === 'driver' ? 'driver' : undefined
      }
      onUpdated={onUpdated}
    />
  );

  const isCompleting = confirmAction === 'complete';
  const confirmDialog = (
    <ConfirmationDialog
      open={confirmAction !== null}
      onOpenChange={(open) => {
        if (!open) setConfirmAction(null);
      }}
      title={isCompleting ? t('completeConfirmTitle') : t('cancelConfirmTitle')}
      description={
        isCompleting
          ? t('completeConfirmDescription', { name: customerName })
          : t('cancelConfirmDescription', { name: customerName })
      }
      onConfirm={() => quickChange(isCompleting ? ORDER_STATUS.COMPLETED : ORDER_STATUS.CANCELLED)}
      cancelText={isCompleting ? t('completeCancel') : t('cancelKeep')}
      confirmText={isCompleting ? tRow('actions.completed') : tRow('actions.cancelled')}
      confirmVariant={isCompleting ? 'default' : 'destructive'}
    />
  );

  if (isList) {
    return (
      <article
        data-layout="list"
        data-order-id={order.id}
        tabIndex={-1}
        className={cn(
          'flex flex-col rounded-xl border bg-card p-4 pb-3.5 transition-colors hover:border-input xl:relative xl:grid xl:grid-cols-[14.75rem_minmax(0,1fr)_16rem] xl:p-0',
          CARD_FOCUS_CLASS
        )}
      >
        {header}
        {body}
        {footer}
        {dialog}
        {confirmDialog}
      </article>
    );
  }

  return (
    <article
      data-layout="grid"
      data-order-id={order.id}
      tabIndex={-1}
      className={cn(
        'flex h-full flex-col rounded-xl border bg-card p-4 pb-3.5 transition-colors hover:border-input',
        CARD_FOCUS_CLASS
      )}
    >
      {header}
      {body}
      {footer}
      {dialog}
      {confirmDialog}
    </article>
  );
});
OrderCard.displayName = 'OrderCard';
