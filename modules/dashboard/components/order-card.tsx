'use client';

import type { DeliveryDriverOption } from '@/modules/orders/queries';

import { useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import {
  Clock,
  Eye,
  Loader2,
  MessageSquareText,
  MoreHorizontal,
  Phone,
  ShoppingBag,
  Store,
  Truck,
  User,
  Wallet,
  X,
} from 'lucide-react';

import { toast } from '@/modules/core/hooks/use-toast';
import { formatDateTime } from '@/lib/dates';
import { Button } from '@/modules/core/ui/button';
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
  const tType = useTranslations('Features.dashboard.table.row.type');
  const tPaymentStatus = useTranslations('Features.dashboard.table.row.paymentStatus');
  const tPaymentMethod = useTranslations('Features.dashboard.table.row.paymentMethod');
  const locale = useLocale();
  const router = useRouter();
  const [isUpdating, setIsUpdating] = useState(false);
  const [detailsOpen, setDetailsOpen] = useState(false);

  const status = order.status;
  const SourceIcon = sourceIcons[order.source] ?? MoreHorizontal;
  const TypeIcon = order.orderType === 'delivery' ? Truck : ShoppingBag;
  const nextStatus = NEXT_STATUS[status];
  const isDelivery = order.orderType === 'delivery';
  const isList = layout === 'list';
  const needsFee =
    isDelivery &&
    order.deliveryFee === null &&
    (nextStatus === ORDER_STATUS.READY || nextStatus === ORDER_STATUS.COMPLETED);
  const needsDriver = isDelivery && nextStatus === ORDER_STATUS.COMPLETED && !order.deliveredBy;
  const itemsSummary = items.map((item) => `${item.quantity}× ${item.name}`).join(' · ');

  const quickChange = async (newStatus: OrderStatus) => {
    try {
      setIsUpdating(true);
      await updateStatus(order.id, newStatus);
      onUpdated(order.id, { status: newStatus });
      router.refresh();
    } catch (error) {
      toast({
        title: t('updateFailed'),
        description: (error as Error).message,
        variant: 'destructive',
      });
    } finally {
      setIsUpdating(false);
    }
  };

  const sourceIcon = (
    <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
      <SourceIcon
        className="size-4"
        aria-hidden="true"
      />
    </div>
  );

  const timestamp = (
    <p className="flex flex-wrap items-center gap-x-1 gap-y-0.5 font-mono text-[11px] text-muted-foreground">
      <Clock
        className="size-3 shrink-0"
        aria-hidden="true"
      />
      <span className="whitespace-nowrap">
        {formatDateTime(order.createdAt, { locale, hour: '2-digit', minute: '2-digit' })}
      </span>
      <span aria-hidden="true">·</span>
      <span className="whitespace-nowrap">#{order.id.slice(0, 6).toUpperCase()}</span>
    </p>
  );

  const metaLine = (
    <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
      <span className="inline-flex items-center gap-1">
        <SourceIcon
          className="size-3"
          aria-hidden="true"
        />
        {tSource(order.source)}
      </span>
      <span aria-hidden="true">·</span>
      <span className="inline-flex items-center gap-1">
        <TypeIcon
          className="size-3"
          aria-hidden="true"
        />
        {tType(order.orderType)}
      </span>
      <span aria-hidden="true">·</span>
      <span className="inline-flex items-center gap-1">
        <Wallet
          className="size-3"
          aria-hidden="true"
        />
        {tPaymentStatus(order.paymentStatus)} · {tPaymentMethod(order.paymentMethod)}
      </span>
    </p>
  );

  const hasPeople = Boolean(order.takenBy ?? order.deliveredBy);
  const customerName = order.contactName ? order.contactName : t('unnamedCustomer');

  const peopleRow = hasPeople && (
    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
      {order.takenBy && (
        <p className="flex min-w-0 items-center gap-1">
          <User
            className="size-3 shrink-0"
            aria-hidden="true"
          />
          <span className="truncate">{tRow('takenBy', { name: order.takenBy.name })}</span>
        </p>
      )}
      {order.deliveredBy && (
        <p className="ml-auto flex min-w-0 items-center gap-1">
          <Truck
            className="size-3 shrink-0"
            aria-hidden="true"
          />
          <span className="truncate">{tRow('deliveredBy', { name: order.deliveredBy.name })}</span>
        </p>
      )}
    </div>
  );

  const warnings = (needsFee || needsDriver) && (
    <p
      role="status"
      className="text-[11px] text-warning"
    >
      {needsFee ? tRow('deliveryFeeRequired') : tRow('driverRequired')}
    </p>
  );

  const actions = (
    <div className="ml-auto flex shrink-0 items-center gap-2 self-end">
      {nextStatus && (
        <Button
          type="button"
          size="sm"
          disabled={isUpdating}
          onClick={() => void quickChange(nextStatus)}
        >
          {isUpdating && (
            <Loader2
              className="size-3 animate-spin"
              aria-hidden="true"
            />
          )}
          {tRow(`actions.${nextStatus}`)}
        </Button>
      )}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            type="button"
            variant="outline"
            size="icon-sm"
            aria-label={t('orderActions')}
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
              onSelect={() => void quickChange(ORDER_STATUS.CANCELLED)}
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

  if (isList) {
    return (
      <article
        data-layout="list"
        className="flex flex-col rounded-xl border bg-card p-3 transition-colors hover:border-border/80 sm:p-4"
      >
        <div className="flex min-w-0 items-start gap-3">
          {sourceIcon}
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
              <div className="flex min-w-0 flex-wrap items-center gap-2">
                <h2 className="min-w-0 truncate text-sm font-semibold">{customerName}</h2>
                <OrderStatusBadge status={status} />
              </div>
              {timestamp}
            </div>
            <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{itemsSummary}</p>
            {order.notes && (
              <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">“{order.notes}”</p>
            )}
            <div className="mt-2">{metaLine}</div>
            {hasPeople && <div className="mt-2">{peopleRow}</div>}
            {(needsFee || needsDriver) && <div className="mt-1.5">{warnings}</div>}
          </div>
        </div>
        <div
          data-slot="order-footer"
          className="mt-3 shrink-0 border-t pt-3"
        >
          <OrderMoneySummary
            subtotal={order.subtotal}
            deliveryFee={order.deliveryFee}
            total={order.total}
            actions={actions}
          />
        </div>
        {dialog}
      </article>
    );
  }

  return (
    <article
      data-layout="grid"
      className="flex h-full flex-col rounded-xl border bg-card p-4 transition-colors hover:border-border/80"
    >
      <div className="flex items-start gap-3">
        {sourceIcon}
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <h2 className="min-w-0 truncate text-sm font-semibold">{customerName}</h2>
            <OrderStatusBadge status={status} />
          </div>
          <div className="mt-0.5">{timestamp}</div>
        </div>
      </div>

      <p className="mt-3 flex-1 text-xs leading-relaxed text-muted-foreground">{itemsSummary}</p>

      {order.notes && (
        <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">“{order.notes}”</p>
      )}

      <div className="mt-2">{metaLine}</div>
      {hasPeople && <div className="mt-2">{peopleRow}</div>}
      {(needsFee || needsDriver) && <div className="mt-1.5">{warnings}</div>}

      <div
        data-slot="order-footer"
        className="mt-4 shrink-0 border-t pt-3"
      >
        <OrderMoneySummary
          subtotal={order.subtotal}
          deliveryFee={order.deliveryFee}
          total={order.total}
          actions={actions}
        />
      </div>
      {dialog}
    </article>
  );
}
