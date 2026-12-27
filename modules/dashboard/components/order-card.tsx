'use client';

import type { DeliveryFeeBreakdown } from '@/modules/orders/helpers';
import type { DeliveryDriverOption } from '@/modules/orders/queries';
import type { DashboardOrderView, OrderDetailsPatch } from '@/modules/orders/types';

import { memo, useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import {
  ArrowRight,
  Ban,
  Clock,
  Eye,
  Loader2,
  MoreHorizontal,
  Pencil,
  TriangleAlert,
  Undo2,
} from 'lucide-react';

import { formatTime } from '@/lib/dates';
import { formatCustomerName } from '@/modules/customers/name';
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
import { OrderTypeMeta } from '@/modules/orders/components/order-meta-badges';
import { canCancel, getDeliveryFeeBreakdown } from '@/modules/orders/helpers';
import { getNextStepBlockers, PREVIOUS_STATUS } from '@/modules/orders/requirements';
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
  detailsOpen: boolean;
  onDetailsOpenChange: (orderId: string, open: boolean) => void;
}

const MAX_VISIBLE_ITEMS = 3;
/** Fallback clamp guess used only when layout cannot be measured (tests/print). */
const NOTE_COLLAPSED_CHARS = 84;
const CARD_FOCUS_CLASS =
  'outline-none focus-visible:outline-[2px] focus-visible:outline-offset-2 focus-visible:outline-solid focus-visible:outline-ring';

/**
 * Ticket-stub notches centred on the tear line. The pseudo fill matches the
 * board canvas (muted/30 over the app panel) so the notch reads as a cutout.
 * Discs are offset 1px outward so their centres sit on the card borderline
 * itself and the fill covers the border segment across the notch mouth.
 */
const HORIZONTAL_TEAR_NOTCHES =
  "before:pointer-events-none before:absolute before:left-[-7px] before:top-[-7px] before:size-3 before:rounded-full before:border before:border-border before:bg-muted/30 before:content-[''] before:[clip-path:inset(0_0_0_50%)] after:pointer-events-none after:absolute after:right-[-7px] after:top-[-7px] after:size-3 after:rounded-full after:border after:border-border after:bg-muted/30 after:content-[''] after:[clip-path:inset(0_50%_0_0)]";

function OrderCardMoney({
  order,
  breakdown,
  wrapCaption = false,
}: {
  order: DashboardOrderView['order'];
  breakdown: DeliveryFeeBreakdown;
  wrapCaption?: boolean;
}) {
  const tRow = useTranslations('Features.dashboard.table.row');
  const tStatus = useTranslations('Features.dashboard.table.row.paymentStatus');
  const tMethod = useTranslations('Features.dashboard.table.row.paymentMethod');
  const locale = useLocale();

  const { showDelivery, feePending: isPending } = breakdown;
  const feeText =
    !isPending && showDelivery && order.deliveryFee !== null
      ? formatMoney(order.deliveryFee, { locale })
      : null;
  let totalCaption: ReactNode = tRow('total');
  if (isPending) {
    totalCaption = tRow('totalExclDelivery');
  } else if (feeText) {
    totalCaption = tRow.rich('totalInclDelivery', {
      fee: feeText,
      amount: (chunks) => <span className="font-mono">{chunks}</span>,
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
      className="flex min-w-0 flex-col"
    >
      <p
        className={cn(
          'text-xs leading-[1.3]',
          !wrapCaption && 'whitespace-nowrap',
          isPending ? 'font-semibold text-warning' : 'text-muted-foreground'
        )}
      >
        {totalCaption}
      </p>
      <p
        className={cn(
          'mt-px whitespace-nowrap font-mono text-lg font-semibold leading-[1.15] tracking-[-0.02em] tabular-nums',
          isPending && 'text-warning'
        )}
      >
        {formatMoney(order.total, { locale })}
      </p>
      {isPaid ? (
        <p className="mt-1 flex w-fit items-center gap-1 whitespace-nowrap text-xs font-medium leading-[1.3] text-success">
          <span
            aria-hidden="true"
            className="size-1.5 shrink-0 rounded-full bg-success"
          />
          {paymentLabel}
        </p>
      ) : (
        <p className="mt-1 flex w-fit items-center gap-1 whitespace-nowrap text-xs font-semibold leading-[1.3] text-warning">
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
  const [noteExpanded, setNoteExpanded] = useState(false);
  const [noteOverflows, setNoteOverflows] = useState<boolean | null>(null);
  const articleRef = useRef<HTMLElement>(null);
  const noteTextId = useId();
  const { isUpdating, changeStatus } = useOrderMutations({ onUpdated });

  // Clear a card-triggered focus intent if the parent closes details externally.
  if (detailsWasOpen !== detailsOpen) {
    setDetailsWasOpen(detailsOpen);
    if (!detailsOpen && detailsIntent !== null) {
      setDetailsIntent(null);
    }
  }

  const noteText = order.notes ?? '';
  useEffect(() => {
    if (noteExpanded) return;
    const measure = () => {
      // The note renders twice in list layout (stacked + xl copies); only the
      // visible copy has measurable layout, the hidden one reports 0.
      const spans = articleRef.current?.querySelectorAll<HTMLElement>('[data-note-text]');
      if (!spans) return;
      for (const el of spans) {
        if (el.scrollHeight > 0) {
          setNoteOverflows(el.scrollHeight > el.clientHeight + 1);
          break;
        }
      }
    };
    measure();
    if (typeof ResizeObserver === 'undefined' || !articleRef.current) {
      window.addEventListener('resize', measure);
      return () => window.removeEventListener('resize', measure);
    }
    const observer = new ResizeObserver(measure);
    observer.observe(articleRef.current);
    return () => observer.disconnect();
  }, [noteText, noteExpanded]);
  const canExpandNote = noteOverflows ?? noteText.length > NOTE_COLLAPSED_CHARS;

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
      return {
        label: tRow('actions.addDeliveryFee'),
        kind: 'blocker' as const,
        onClick: () => openDetails('fee'),
      };
    }
    if (driverBlocksNextStep) {
      return {
        label: tRow('actions.assignDriver'),
        kind: 'blocker' as const,
        onClick: () => openDetails('driver'),
      };
    }
    if (!nextStatus) return null;
    if (nextStatus === ORDER_STATUS.COMPLETED) {
      return {
        label: tRow(`actions.${nextStatus}`),
        kind: 'transition' as const,
        onClick: () => setConfirmAction('complete'),
      };
    }
    return {
      label: tRow(`actions.${nextStatus}`),
      kind: 'transition' as const,
      onClick: () => void quickChange(nextStatus),
    };
  };
  const nextAction = getNextAction();
  const previousStatus = PREVIOUS_STATUS[status];

  const customerName = order.contactName
    ? formatCustomerName(order.contactName)
    : t('unnamedCustomer');
  const visibleItems = items.slice(0, MAX_VISIBLE_ITEMS);
  const hiddenItemsCount = items.length - visibleItems.length;

  const ageNode = ageLabel ? (
    <span
      className={cn(
        'inline-flex shrink-0 items-center gap-1 whitespace-nowrap pt-0.5 font-mono text-xs font-medium leading-[1.3]',
        ageStale ? 'text-destructive' : 'text-muted-foreground'
      )}
      aria-label={t('elapsedAge', { age: ageLabel })}
    >
      {ageStale ? (
        <TriangleAlert
          className="size-3 shrink-0"
          strokeWidth={2.2}
          aria-hidden="true"
        />
      ) : (
        <Clock
          className="size-3 shrink-0"
          strokeWidth={2.2}
          aria-hidden="true"
        />
      )}
      {ageStale ? t('overdueAge', { age: ageLabel }) : ageLabel}
    </span>
  ) : null;

  const statusChip = <OrderStatusBadge status={status} />;

  const nameButton = (
    <h2 className="min-w-0 max-w-full text-base font-semibold leading-tight tracking-[-0.01em]">
      <button
        type="button"
        data-slot="button"
        onClick={() => openDetails()}
        title={order.contactName ? formatCustomerName(order.contactName) : undefined}
        className="flex min-w-0 max-w-full items-center truncate text-left underline-offset-2 hover:underline"
      >
        <span className="truncate">{customerName}</span>
      </button>
    </h2>
  );

  const metaRow = (chip: ReactNode) => (
    <p className="mt-[5px] flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs leading-none text-muted-foreground">
      <OrderTypeMeta
        orderType={order.orderType}
        className="h-4 gap-[3px] font-medium leading-none text-foreground/85"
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
      {chip}
    </p>
  );

  const header = (
    <div className="min-w-0">
      <div className="flex max-w-full items-start justify-between gap-2.5">
        {nameButton}
        {ageNode}
      </div>
      {metaRow(<span className="ml-auto shrink-0">{statusChip}</span>)}
    </div>
  );

  const noteBlock = order.notes ? (
    <div className="mt-[0.65rem] flex items-start gap-1.5 rounded-r-sm border-l-[3px] border-warm-gray bg-muted px-2 py-1.5">
      <Pencil
        className="mt-0.5 size-3 shrink-0 text-muted-foreground"
        aria-hidden="true"
      />
      <p className="min-w-0 text-xs leading-[1.45] text-foreground">
        <span className="font-semibold">{t('noteLabel')}</span>{' '}
        <span
          id={noteTextId}
          data-note-text
          className={cn(!noteExpanded && 'line-clamp-2')}
        >
          {order.notes}
        </span>{' '}
        {canExpandNote && (
          <button
            type="button"
            data-slot="inline-link"
            aria-expanded={noteExpanded}
            aria-controls={noteTextId}
            onClick={() => setNoteExpanded((value) => !value)}
            className="font-semibold text-link underline underline-offset-2 hover:no-underline"
          >
            {noteExpanded ? t('showLessNote') : t('showFullNote')}
          </button>
        )}
      </p>
    </div>
  ) : null;

  const itemRows = (
    <ul className="flex flex-col gap-[0.3rem]">
      {visibleItems.map((item) => (
        <li
          key={item.id}
          className="grid grid-cols-[1.7rem_minmax(0,1fr)] items-baseline gap-[0.45rem] rounded-md bg-muted/50 px-[0.45rem] py-[0.12rem] text-sm leading-[1.45] text-foreground"
        >
          <span className="whitespace-nowrap font-mono text-xs font-medium text-foreground/70">
            {item.quantity}
            <span className="text-muted-foreground">×</span>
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
  );

  const overflowButton = hiddenItemsCount > 0 && (
    <button
      type="button"
      data-slot="inline-link"
      onClick={() => openDetails()}
      className="mt-[0.3rem] self-start pl-[2.6rem] text-left text-xs font-semibold leading-[1.4] text-link underline-offset-2 hover:underline"
    >
      {t('moreItems', { count: hiddenItemsCount })}
    </button>
  );

  const ledger = (
    <div
      data-slot="order-ledger"
      className="mt-3 flex flex-col border-t border-border/65 pt-[0.7rem]"
    >
      {itemRows}
      {overflowButton}
      {noteBlock}
    </div>
  );

  const actions = (
    <div className="flex shrink-0 flex-wrap items-center gap-2">
      {nextAction && (
        <Button
          type="button"
          variant={nextAction.kind === 'blocker' ? 'advance-blocker' : 'default'}
          size="card-action"
          disabled={isUpdating}
          onClick={nextAction.onClick}
        >
          {isUpdating ? (
            <Loader2
              className="size-3.5 animate-spin"
              aria-hidden="true"
            />
          ) : nextAction.kind === 'blocker' ? (
            <Pencil aria-hidden="true" />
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
          {previousStatus && (
            <DropdownMenuItem
              disabled={isUpdating}
              onSelect={() => void quickChange(previousStatus)}
            >
              <Undo2
                className="size-4"
                aria-hidden="true"
              />
              {t('moveBack')}
            </DropdownMenuItem>
          )}
          {canCancel(status) && (
            <DropdownMenuItem
              className="text-destructive focus:text-destructive"
              disabled={isUpdating}
              onSelect={() => setConfirmAction('cancel')}
            >
              <Ban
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

  const money = (
    <OrderCardMoney
      order={order}
      breakdown={deliveryFeeBreakdown}
      wrapCaption={isList}
    />
  );

  const gridFooter = (
    <footer
      data-slot="order-footer"
      className={cn(
        'relative -mx-4 mt-[0.7rem] flex flex-wrap items-center justify-between gap-x-2.5 gap-y-2 border-t border-dashed border-border px-4 py-[0.875rem]',
        HORIZONTAL_TEAR_NOTCHES
      )}
    >
      {money}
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
      ageStale={ageStale}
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
    const inlineItems = (
      <p className="flex flex-wrap items-baseline gap-[0.35rem] text-sm leading-[1.5] text-foreground">
        {visibleItems.map((item) => (
          <span
            key={item.id}
            className="whitespace-nowrap rounded-md bg-muted/50 px-2 py-[0.14rem]"
          >
            <span className="font-mono text-xs font-medium text-foreground/70">
              {item.quantity}
              <span className="text-muted-foreground">×</span>
            </span>{' '}
            {item.name}
          </span>
        ))}
        {hiddenItemsCount > 0 && (
          <button
            type="button"
            data-slot="inline-link"
            onClick={() => openDetails()}
            className="inline-flex items-center rounded-md px-2 py-[0.14rem] text-left text-sm font-semibold leading-[1.5] text-link underline-offset-2 hover:underline"
          >
            {t('moreItems', { count: hiddenItemsCount })}
          </button>
        )}
      </p>
    );

    return (
      <article
        ref={articleRef}
        data-layout="list"
        data-order-id={order.id}
        tabIndex={-1}
        className={cn(
          'flex flex-col rounded-xl border bg-card px-4 pt-4 pb-0 transition-colors hover:border-input xl:flex-row xl:items-stretch xl:p-0',
          CARD_FOCUS_CLASS
        )}
      >
        <div className="min-w-0 xl:w-[14rem] xl:shrink-0 xl:self-center xl:px-4 xl:py-[0.9rem]">
          <div className="flex max-w-full items-start justify-between gap-2.5 xl:justify-start">
            {nameButton}
            <span className="xl:hidden">{ageNode}</span>
          </div>
          {metaRow(<span className="ml-auto shrink-0 xl:hidden">{statusChip}</span>)}
          <span className="mt-2 hidden w-fit xl:block">{statusChip}</span>
        </div>

        <div className="flex min-w-0 flex-1 flex-col xl:block xl:self-center xl:px-4 xl:py-[0.9rem]">
          <div className="flex flex-col flex-1 xl:hidden">{ledger}</div>
          <div className="hidden xl:block">
            {inlineItems}
            {noteBlock}
          </div>
        </div>

        <div
          aria-hidden="true"
          className="relative hidden w-0 shrink-0 border-l border-dashed border-border xl:block"
        >
          <span className="pointer-events-none absolute -left-px -top-px size-[0.875rem] -translate-x-1/2 -translate-y-1/2 rounded-full border border-border bg-muted/30 [clip-path:inset(50%_0_0_0)]" />
          <span className="pointer-events-none absolute -bottom-px -left-px size-[0.875rem] -translate-x-1/2 translate-y-1/2 rounded-full border border-border bg-muted/30 [clip-path:inset(0_0_50%_0)]" />
        </div>

        <div
          data-slot="order-footer"
          className={cn(
            'relative -mx-4 mt-[0.7rem] flex flex-wrap items-center justify-between gap-x-2.5 gap-y-2 border-t border-dashed border-border px-4 py-[0.875rem] xl:contents',
            HORIZONTAL_TEAR_NOTCHES
          )}
        >
          <div className="xl:w-[10.5rem] xl:shrink-0 xl:self-center xl:pl-4">{money}</div>
          <div className="flex shrink-0 flex-col gap-2 xl:w-[14.25rem] xl:items-end xl:self-center xl:pr-4">
            <span className="hidden xl:block">{ageNode}</span>
            {actions}
          </div>
        </div>

        {dialog}
        {confirmDialog}
      </article>
    );
  }

  return (
    <article
      ref={articleRef}
      data-layout="grid"
      data-order-id={order.id}
      tabIndex={-1}
      className={cn(
        'flex flex-col rounded-xl border bg-card px-4 pt-4 pb-0 transition-colors hover:border-input',
        CARD_FOCUS_CLASS
      )}
    >
      {header}
      {ledger}
      {gridFooter}
      {dialog}
      {confirmDialog}
    </article>
  );
});
OrderCard.displayName = 'OrderCard';
