'use client';

import type { DeliveryDriverOption } from '@/modules/orders/queries';

import { useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { Eye, Loader2, MessageSquareText, MoreHorizontal, Phone, Store, X } from 'lucide-react';

import { toast } from '@/modules/core/hooks/use-toast';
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
import {
  OrderDetailsDialog,
  type OrderDetailsPatch,
} from '@/modules/orders/components/order-details-dialog';
import { OrderStatusBadge } from '@/modules/orders/components/order-status-badge';
import { updateStatus } from '@/modules/orders/actions/actions';
import { NEXT_STATUS, canCancel } from '@/modules/orders/helpers';
import {
  ORDER_SOURCE,
  ORDER_STATUS,
  type DashboardOrderView,
  type OrderStatus,
} from '@/modules/orders/types';

const sourceIcons = {
  [ORDER_SOURCE.PHONE]: Phone,
  [ORDER_SOURCE.TEXT]: MessageSquareText,
  [ORDER_SOURCE.WALK_IN]: Store,
  [ORDER_SOURCE.OTHER]: MoreHorizontal,
} as const;

interface Props {
  view: DashboardOrderView;
  drivers?: DeliveryDriverOption[];
  layout?: 'grid' | 'list';
  onUpdated: (id: string, patch: OrderDetailsPatch) => void;
}

export function OrderCard({ view, drivers = [], layout = 'grid', onUpdated }: Props) {
  const { order, items } = view;
  const t = useTranslations('Features.dashboard.orders');
  const tRow = useTranslations('Features.dashboard.table.row');
  const tSource = useTranslations('Features.dashboard.table.row.source');
  const tPaymentStatus = useTranslations('Features.dashboard.table.row.paymentStatus');
  const tPaymentMethod = useTranslations('Features.dashboard.table.row.paymentMethod');
  const locale = useLocale();
  const router = useRouter();
  const [isUpdating, setIsUpdating] = useState(false);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);

  const status = order.status;
  const SourceIcon = sourceIcons[order.source] ?? MoreHorizontal;
  const nextStatus = NEXT_STATUS[status];
  const isDelivery = order.orderType === 'delivery';
  const isList = layout === 'list';
  const needsFee =
    isDelivery &&
    order.deliveryFee === null &&
    (nextStatus === ORDER_STATUS.READY || nextStatus === ORDER_STATUS.COMPLETED);
  const needsDriver = isDelivery && nextStatus === ORDER_STATUS.COMPLETED && !order.deliveredBy;

  const quickChange = async (newStatus: OrderStatus): Promise<boolean> => {
    try {
      setIsUpdating(true);
      await updateStatus(order.id, newStatus);
      onUpdated(order.id, { status: newStatus });
      router.refresh();
      return true;
    } catch (error) {
      toast({
        title: t('updateFailed'),
        description: (error as Error).message,
        variant: 'destructive',
      });
      return false;
    } finally {
      setIsUpdating(false);
    }
  };

  const getNextAction = () => {
    if (needsFee) {
      return { label: tRow('actions.addDeliveryFee'), onClick: () => setDetailsOpen(true) };
    }
    if (needsDriver) {
      return { label: tRow('actions.assignDriver'), onClick: () => setDetailsOpen(true) };
    }
    if (!nextStatus) return null;
    return { label: tRow(`actions.${nextStatus}`), onClick: () => void quickChange(nextStatus) };
  };
  const nextAction = getNextAction();

  const customerName = order.contactName ? order.contactName : t('unnamedCustomer');

  const sourceIcon = (
    <span
      role="img"
      aria-label={tSource(order.source)}
      title={tSource(order.source)}
      className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary"
    >
      <SourceIcon
        className="size-3.5"
        aria-hidden="true"
      />
    </span>
  );

  const heading = (
    <div className="flex min-w-0 items-center gap-2.5">
      {sourceIcon}
      <h2 className="min-w-0 truncate text-[15px] font-semibold leading-tight">{customerName}</h2>
    </div>
  );

  const timestamp = (
    <p className="mt-1.5 font-mono text-[11px] text-muted-foreground">
      <span className="whitespace-nowrap">
        {formatDateTime(order.createdAt, { locale, hour: '2-digit', minute: '2-digit' })}
      </span>
      <span
        className="mx-1"
        aria-hidden="true"
      >
        ·
      </span>
      <span className="whitespace-nowrap">#{order.id.slice(0, 6).toUpperCase()}</span>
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
    <p className="text-xs text-muted-foreground">
      {tPaymentStatus(order.paymentStatus)} · {tPaymentMethod(order.paymentMethod)}
    </p>
  );

  const actions = (
    <div className="ml-auto flex shrink-0 items-center gap-2">
      {nextAction && (
        <Button
          type="button"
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
              onSelect={() => setCancelOpen(true)}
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
      order={{
        id: order.id,
        subtotal: order.subtotal,
        deliveryFee: order.deliveryFee,
        total: order.total,
        status,
        source: order.source,
        orderType: order.orderType,
        paymentMethod: order.paymentMethod,
        paymentStatus: order.paymentStatus,
        contactName: order.contactName,
        contactPhone: order.contactPhone,
        deliveryAddress: order.deliveryAddress,
        notes: order.notes,
        createdAt: order.createdAt,
        takenBy: order.takenBy,
        deliveredBy: order.deliveredBy ?? null,
      }}
      items={items}
      drivers={drivers}
      statusHistory={order.statusHistory}
      paymentHistory={order.paymentHistory ?? []}
      onUpdated={onUpdated}
    />
  );

  const cancelDialog = (
    <ConfirmationDialog
      open={cancelOpen}
      onOpenChange={setCancelOpen}
      title={t('cancelConfirmTitle')}
      description={t('cancelConfirmDescription', { name: customerName })}
      onConfirm={() => {
        void quickChange(ORDER_STATUS.CANCELLED).then((ok) => {
          if (ok) setCancelOpen(false);
        });
      }}
      isLoading={isUpdating}
      cancelText={t('cancelKeep')}
      confirmText={tRow('actions.cancelled')}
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
            />
          </div>
        </div>
        {dialog}
        {cancelDialog}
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
        />
      </div>
      {dialog}
      {cancelDialog}
    </article>
  );
}
