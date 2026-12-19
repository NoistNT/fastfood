'use client';

import type { DeliveryDriverOption } from '@/modules/orders/queries';

import { memo, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { Eye, Loader2, MoreHorizontal, X } from 'lucide-react';

import { formatDateTime } from '@/lib/dates';
import { Button } from '@/modules/core/ui/button';
import { ConfirmationDialog } from '@/modules/core/ui/confirmation-dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/modules/core/ui/dropdown-menu';
import { OrderMoneySummary } from '@/modules/orders/components/order-money-summary';
import { OrderDetailsDialog } from '@/modules/orders/components/order-details-dialog';
import { OrderStatusBadge } from '@/modules/orders/components/order-status-badge';
import { OrderSourceBadge, OrderTypeBadge } from '@/modules/orders/components/order-meta-badges';
import { canCancel, getDeliveryFeeBreakdown } from '@/modules/orders/helpers';
import { getNextStepBlockers } from '@/modules/orders/requirements';
import {
  ORDER_STATUS,
  type DashboardOrderView,
  type OrderDetailsPatch,
} from '@/modules/orders/types';
import { useOrderMutations } from '@/modules/orders/use-order-mutations';

interface Props {
  view: DashboardOrderView;
  drivers?: DeliveryDriverOption[];
  layout?: 'grid' | 'list';
  onUpdated: (id: string, patch: OrderDetailsPatch) => void;
  ageLabel?: string;
  detailsOpen: boolean;
  onDetailsOpenChange: (orderId: string, open: boolean) => void;
}

export const OrderCard = memo(function OrderCard({
  view,
  drivers = [],
  layout = 'grid',
  onUpdated,
  ageLabel,
  detailsOpen,
  onDetailsOpenChange,
}: Props) {
  const { order, items } = view;
  const t = useTranslations('Features.dashboard.orders');
  const tRow = useTranslations('Features.dashboard.table.row');
  const tPaymentStatus = useTranslations('Features.dashboard.table.row.paymentStatus');
  const tPaymentMethod = useTranslations('Features.dashboard.table.row.paymentMethod');
  const locale = useLocale();
  const [confirmAction, setConfirmAction] = useState<'cancel' | 'complete' | null>(null);
  const { isUpdating, changeStatus } = useOrderMutations({ onUpdated });
  const setDetailsOpen = (open: boolean) => onDetailsOpenChange(order.id, open);

  const status = order.status;
  const { nextStatus, feeBlocksNextStep, driverBlocksNextStep } = getNextStepBlockers(order);
  const isList = layout === 'list';
  const deliveryFeeBreakdown = getDeliveryFeeBreakdown(order);

  const quickChange = (newStatus: typeof order.status): Promise<boolean> =>
    changeStatus(order.id, newStatus, t('updateFailed'));

  const getNextAction = () => {
    if (feeBlocksNextStep) {
      return { label: tRow('actions.addDeliveryFee'), onClick: () => setDetailsOpen(true) };
    }
    if (driverBlocksNextStep) {
      return { label: tRow('actions.assignDriver'), onClick: () => setDetailsOpen(true) };
    }
    if (!nextStatus) return null;
    if (nextStatus === ORDER_STATUS.COMPLETED) {
      return { label: tRow(`actions.${nextStatus}`), onClick: () => setConfirmAction('complete') };
    }
    return { label: tRow(`actions.${nextStatus}`), onClick: () => void quickChange(nextStatus) };
  };
  const nextAction = getNextAction();

  const customerName = order.contactName ? order.contactName : t('unnamedCustomer');

  const sourceChip = <OrderSourceBadge source={order.source} />;

  const heading = (
    <div className="flex min-w-0 items-center gap-2">
      {sourceChip}
      <h2
        className="min-w-0 truncate text-[15px] font-semibold leading-tight"
        title={order.contactName || undefined}
      >
        {customerName}
      </h2>
    </div>
  );

  const timestamp = (
    <p className="mt-1.5 flex flex-wrap items-center gap-x-1 gap-y-0.5 font-mono text-[11px] text-muted-foreground">
      <span className="whitespace-nowrap">
        {formatDateTime(order.createdAt, { locale, hour: '2-digit', minute: '2-digit' })}
      </span>
      <span aria-hidden="true">·</span>
      <span className="whitespace-nowrap">#{order.id.slice(0, 8).toUpperCase()}</span>
      {ageLabel && (
        <>
          <span aria-hidden="true">·</span>
          <span
            className="whitespace-nowrap"
            aria-label={t('elapsedAge', { age: ageLabel })}
          >
            {ageLabel}
          </span>
        </>
      )}
    </p>
  );

  const itemsBox = (
    <div className="rounded-lg bg-secondary/70 px-3 py-2.5 text-[13px] leading-relaxed text-foreground">
      {items.map((item, index) => (
        <span key={item.id}>
          {index > 0 && (
            <span
              className="mx-1.5 text-muted-foreground/50"
              aria-hidden="true"
            >
              ·
            </span>
          )}
          <span className="font-mono text-xs text-muted-foreground">{item.quantity}×</span>{' '}
          {item.name}
        </span>
      ))}
    </div>
  );

  const notesBlock = order.notes && (
    <p className="mt-2.5 border-l-2 border-border pl-2.5 text-xs leading-relaxed text-muted-foreground">
      {order.notes}
    </p>
  );

  const paymentLine = (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <p className="text-xs text-muted-foreground">
        {tPaymentStatus(order.paymentStatus)} · {tPaymentMethod(order.paymentMethod)}
      </p>
      <OrderTypeBadge orderType={order.orderType} />
    </div>
  );

  const phoneLink = order.contactPhone && (
    <a
      href={`tel:${order.contactPhone}`}
      className="inline-flex min-h-11 items-center font-mono text-[11px] text-muted-foreground underline-offset-2 hover:text-foreground hover:underline"
    >
      {order.contactPhone}
    </a>
  );

  const actions = (
    <div className="ml-auto flex shrink-0 items-center gap-2">
      {nextAction && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={isUpdating}
          onClick={nextAction.onClick}
        >
          {isUpdating && (
            <Loader2
              className="size-3 animate-spin"
              aria-hidden="true"
            />
          )}
          {nextAction.label}
        </Button>
      )}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            type="button"
            variant="outline"
            size="icon-sm"
            aria-label={t('orderActionsFor', { name: customerName })}
          >
            <MoreHorizontal
              className="size-4"
              aria-hidden="true"
            />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onSelect={() => setDetailsOpen(true)}>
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

  const dialog = detailsOpen && (
    <OrderDetailsDialog
      open={detailsOpen}
      onOpenChange={setDetailsOpen}
      view={view}
      mode="manage"
      drivers={drivers}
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
        className="rounded-xl border bg-card p-4 transition-colors hover:border-border/80 sm:p-5"
      >
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:gap-6">
          <div className="min-w-0 lg:w-64 lg:shrink-0">
            <div className="flex items-center justify-between gap-3">
              {heading}
              <OrderStatusBadge status={status} />
            </div>
            {timestamp}
            <div className="mt-1.5">{paymentLine}</div>
            {phoneLink && <div className="mt-0.5">{phoneLink}</div>}
          </div>
          <div className="min-w-0 flex-1">
            {itemsBox}
            {notesBlock}
          </div>
          <div
            data-slot="order-footer"
            className="shrink-0 border-t pt-3 lg:w-64 lg:border-t-0 lg:pt-0"
          >
            <OrderMoneySummary
              subtotal={order.subtotal}
              deliveryFee={order.deliveryFee}
              total={order.total}
              actions={actions}
              showDelivery={deliveryFeeBreakdown.showDelivery}
              deliveryFeePending={deliveryFeeBreakdown.deliveryFeePending}
            />
          </div>
        </div>
        {dialog}
        {confirmDialog}
      </article>
    );
  }

  return (
    <article
      data-layout="grid"
      className="flex h-full flex-col rounded-xl border bg-card p-4 transition-colors hover:border-border/80 sm:p-5"
    >
      <div className="pb-3 sm:pb-4">
        <div className="flex items-center justify-between gap-3">
          {heading}
          <OrderStatusBadge status={status} />
        </div>
        {timestamp}
        {phoneLink && <div className="mt-0.5">{phoneLink}</div>}
        <div className="mt-4">{itemsBox}</div>
        {notesBlock}
        <div className="mt-3">{paymentLine}</div>
      </div>
      <div
        data-slot="order-footer"
        className="mt-auto shrink-0 border-t pt-3"
      >
        <OrderMoneySummary
          subtotal={order.subtotal}
          deliveryFee={order.deliveryFee}
          total={order.total}
          actions={actions}
          showDelivery={deliveryFeeBreakdown.showDelivery}
          deliveryFeePending={deliveryFeeBreakdown.deliveryFeePending}
        />
      </div>
      {dialog}
      {confirmDialog}
    </article>
  );
});
OrderCard.displayName = 'OrderCard';
