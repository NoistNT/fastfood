'use client';

import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { useRouter } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { Clock, Loader2, MapPin, Pencil, Phone, RefreshCw, Truck } from 'lucide-react';

import { toast } from '@/modules/core/hooks/use-toast';
import { formatCustomerName } from '@/modules/customers/name';
import { formatDateTime, formatDayKey, formatTime, toBusinessDateKey } from '@/lib/dates';
import { formatMoney, sumMoney } from '@/lib/money';
import { Button } from '@/modules/core/ui/button';
import { ConfirmationDialog } from '@/modules/core/ui/confirmation-dialog';
import { OrderStatusBadge } from '@/modules/orders/components/order-status-badge';
import { PaymentStatusBadge } from '@/modules/orders/components/payment-status-badge';
import { getLatestStatusTimestamp } from '@/modules/orders/helpers';
import { getNextStepBlockers } from '@/modules/orders/requirements';
import { ORDER_STATUS, type DashboardOrderView, type OrderStatus } from '@/modules/orders/types';
import { useOrderMutations } from '@/modules/orders/use-order-mutations';

interface DeliveryDashboardProps {
  orders: DashboardOrderView[];
}

const POLL_INTERVAL_MS = 15_000;
const subscribeNoop = () => () => {};
const getClientSnapshot = () => true;
const getServerSnapshot = () => false;

function useIsClient() {
  return useSyncExternalStore(subscribeNoop, getClientSnapshot, getServerSnapshot);
}

export function DeliveryDashboard({ orders }: DeliveryDashboardProps) {
  const t = useTranslations('Features.dashboard.delivery');
  const tRow = useTranslations('Features.dashboard.table.row');
  const locale = useLocale();
  const router = useRouter();
  const { deliveringId, markDelivered: runMarkDelivered } = useOrderMutations();
  const [confirmOrderId, setConfirmOrderId] = useState<string | null>(null);
  const [lastUpdatedAt, setLastUpdatedAt] = useState<Date>(() => new Date());
  const isClient = useIsClient();
  const refresh = useCallback(() => {
    setLastUpdatedAt(new Date());
    router.refresh();
  }, [router]);

  useEffect(() => {
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') refresh();
    }, POLL_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [refresh]);

  const active = useMemo(
    () =>
      orders
        .filter(
          ({ order }) =>
            order.status !== ORDER_STATUS.COMPLETED && order.status !== ORDER_STATUS.CANCELLED
        )
        .sort((a, b) => {
          const rankDiff =
            Number(b.order.status === ORDER_STATUS.READY) -
            Number(a.order.status === ORDER_STATUS.READY);
          if (rankDiff !== 0) return rankDiff;
          return new Date(a.order.createdAt).getTime() - new Date(b.order.createdAt).getTime();
        }),
    [orders]
  );
  const completedEntries = useMemo(
    () =>
      orders
        .filter(({ order }) => order.status === ORDER_STATUS.COMPLETED)
        .map((view) => ({
          view,
          completedAt:
            getLatestStatusTimestamp(view.order.statusHistory, ORDER_STATUS.COMPLETED) ??
            view.order.updatedAt,
        }))
        .sort((a, b) => b.completedAt.getTime() - a.completedAt.getTime()),
    [orders]
  );
  const completedGroups = useMemo(() => {
    const groups = new Map<string, typeof completedEntries>();
    for (const entry of completedEntries) {
      const key = toBusinessDateKey(entry.completedAt);
      const existing = groups.get(key);
      if (existing) existing.push(entry);
      else groups.set(key, [entry]);
    }
    return Array.from(groups, ([key, entries]) => ({ key, entries }));
  }, [completedEntries]);
  const totalEarned = useMemo(
    () => sumMoney(completedEntries.map(({ view }) => view.order.deliveryFee)),
    [completedEntries]
  );
  const confirmOrder = confirmOrderId
    ? (active.find(({ order }) => order.id === confirmOrderId) ?? null)
    : null;
  const confirmContact = confirmOrder?.order.contactName ?? '';
  const confirmName =
    confirmContact.trim().length > 0 ? formatCustomerName(confirmContact) : t('unnamedCustomer');
  const confirmAddressValue = confirmOrder?.order.deliveryAddress ?? '';
  const confirmAddress =
    confirmAddressValue.trim().length > 0 ? confirmAddressValue : t('noAddress');
  const confirmOrderShort = confirmOrder?.order.id.slice(0, 8).toUpperCase() ?? '';
  const confirmDirections = confirmOrder?.order.deliveryDirections.trim() ?? '';
  const confirmInstructions = confirmOrder?.order.deliveryNotes.trim() ?? '';

  const markDelivered = async (orderId: string): Promise<boolean> => {
    const ok = await runMarkDelivered(orderId, t('markDeliveredFailed'));
    if (ok) {
      setLastUpdatedAt(new Date());
      toast({ description: t('markDeliveredSuccess') });
    }
    return ok;
  };

  const statusLabel = (status: OrderStatus) => tRow(`status.${status}`);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{t('title')}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{t('description')}</p>
          {isClient && (
            <p className="mt-1 text-xs text-muted-foreground">
              {t('lastUpdated', { time: formatTime(lastUpdatedAt, { locale }) })}
            </p>
          )}
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={refresh}
        >
          <RefreshCw
            className="size-3.5"
            aria-hidden="true"
          />
          {t('refresh')}
        </Button>
      </div>

      <div className="grid grid-cols-3 gap-2">
        <div className="rounded-xl border bg-card p-3">
          <p className="text-xs text-muted-foreground">{t('activeCount')}</p>
          <p className="mt-1 font-mono text-2xl font-semibold">{active.length}</p>
        </div>
        <div className="rounded-xl border bg-card p-3">
          <p className="text-xs text-muted-foreground">{t('completedCount')}</p>
          <p className="mt-1 font-mono text-2xl font-semibold">{completedEntries.length}</p>
        </div>
        <div className="rounded-xl border bg-card p-3">
          <p className="text-xs text-muted-foreground">{t('totalEarned')}</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-success">
            {formatMoney(totalEarned, { locale })}
          </p>
        </div>
      </div>

      <section className="space-y-3">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
          {t('activeSection')}
        </h2>
        {active.length === 0 ? (
          <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed bg-card/50 px-4 py-8 text-center">
            <p className="text-sm text-muted-foreground">{t('emptyActive')}</p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={refresh}
            >
              {t('refresh')}
            </Button>
          </div>
        ) : (
          <div className="grid gap-4">
            {active.map(({ order, items }) => {
              const isReady = order.status === ORDER_STATUS.READY;
              const hasFee = order.deliveryFee !== null;
              const { feeBlocksNextStep } = getNextStepBlockers(order);
              return (
                <article
                  key={order.id}
                  className="rounded-xl border bg-card p-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3
                        className="truncate text-base font-semibold"
                        title={
                          order.contactName ? formatCustomerName(order.contactName) : undefined
                        }
                      >
                        {order.contactName ? formatCustomerName(order.contactName) : '—'}
                      </h3>
                      <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 font-mono text-xs text-muted-foreground">
                        <Clock
                          className="size-3 shrink-0"
                          aria-hidden="true"
                        />
                        <span className="whitespace-nowrap">
                          {formatDateTime(order.createdAt, {
                            locale,
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="whitespace-nowrap">
                          #{order.id.slice(0, 8).toUpperCase()}
                        </span>
                      </p>
                    </div>
                    <OrderStatusBadge status={order.status} />
                  </div>

                  <dl className="mt-3 space-y-2 text-sm">
                    <div className="flex items-start gap-2">
                      <dt className="sr-only">{t('address')}</dt>
                      <MapPin
                        className="mt-0.5 size-4 shrink-0 text-link"
                        aria-hidden="true"
                      />
                      <dd className="min-w-0 break-words text-muted-foreground">
                        {order.deliveryAddress || '—'}
                      </dd>
                    </div>
                    {order.deliveryDirections && (
                      <div className="flex items-start gap-2">
                        <dt className="text-xs text-muted-foreground">{t('addressDirections')}</dt>
                        <dd className="flex-1 text-xs text-muted-foreground">
                          {order.deliveryDirections}
                        </dd>
                      </div>
                    )}
                    {order.deliveryNotes && (
                      <div className="flex items-start gap-2">
                        <dt className="text-xs text-muted-foreground">
                          {t('deliveryInstructions')}
                        </dt>
                        <dd className="flex-1 text-xs text-muted-foreground">
                          {order.deliveryNotes}
                        </dd>
                      </div>
                    )}
                    {order.contactPhone && (
                      <div className="flex items-center gap-2">
                        <dt className="sr-only">{t('phone')}</dt>
                        <Phone
                          className="size-4 shrink-0 text-muted-foreground"
                          aria-hidden="true"
                        />
                        <dd>
                          <a
                            href={`tel:${order.contactPhone}`}
                            className="inline-flex min-h-11 items-center font-mono text-sm hover:underline"
                          >
                            {order.contactPhone}
                          </a>
                        </dd>
                      </div>
                    )}
                    <div className="flex items-start gap-2">
                      <dt className="text-xs text-muted-foreground">{t('items')}</dt>
                      <dd className="flex-1 text-xs text-muted-foreground">
                        {items.map((item) => `${item.quantity}× ${item.name}`).join(' · ')}
                      </dd>
                    </div>
                  </dl>

                  {order.notes && (
                    <div className="mt-[0.65rem] flex items-start gap-1.5 rounded-r-sm border-l-[3px] border-warm-gray bg-muted px-2 py-1.5">
                      <Pencil
                        className="mt-0.5 size-3 shrink-0 text-muted-foreground"
                        aria-hidden="true"
                      />
                      <p className="min-w-0 text-xs leading-[1.45] text-foreground">
                        <span className="font-semibold">{t('notes')}</span>{' '}
                        <span className="break-words">“{order.notes}”</span>
                      </p>
                    </div>
                  )}

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-muted/30 px-3 py-2 text-xs">
                    <span>
                      <span className="text-muted-foreground">{t('customerPayment')}: </span>
                      <span className="font-mono font-medium">
                        {formatMoney(order.total, { locale })}
                      </span>
                    </span>
                    <PaymentStatusBadge
                      status={order.paymentStatus}
                      method={order.paymentMethod}
                    />
                  </div>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t pt-3">
                    <div>
                      <p className="text-xs uppercase tracking-wide text-muted-foreground">
                        {t('driverFee')}
                      </p>
                      <p
                        className={
                          hasFee
                            ? 'font-mono text-base font-semibold'
                            : 'text-base font-semibold text-muted-foreground'
                        }
                      >
                        {hasFee
                          ? formatMoney(order.deliveryFee ?? '0.00', { locale })
                          : t('feeNotSet')}
                      </p>
                    </div>
                    {isReady ? (
                      feeBlocksNextStep ? (
                        <p className="text-xs text-warning">{t('waitingFee')}</p>
                      ) : (
                        <Button
                          type="button"
                          size="default"
                          disabled={deliveringId === order.id}
                          onClick={() => setConfirmOrderId(order.id)}
                        >
                          {deliveringId === order.id && (
                            <Loader2
                              className="size-3.5 animate-spin"
                              aria-hidden="true"
                            />
                          )}
                          {t('markDelivered')}
                        </Button>
                      )
                    ) : (
                      <p className="text-xs text-muted-foreground">{t('waitingKitchen')}</p>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
          {t('completedSection')}
        </h2>
        {completedEntries.length === 0 ? (
          <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed bg-card/50 px-4 py-8 text-center">
            <p className="text-sm text-muted-foreground">{t('emptyCompleted')}</p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={refresh}
            >
              {t('refresh')}
            </Button>
          </div>
        ) : (
          <div className="space-y-4">
            {completedGroups.map((group) => (
              <div
                key={group.key}
                className="space-y-2"
              >
                <h3 className="text-xs font-medium text-muted-foreground">
                  {formatDayKey(group.key, {
                    locale,
                    weekday: 'short',
                    month: 'short',
                    day: 'numeric',
                  })}
                </h3>
                <ul className="divide-y overflow-hidden rounded-xl border bg-card">
                  {group.entries.map(({ view, completedAt }) => {
                    const { order } = view;
                    return (
                      <li
                        key={order.id}
                        className="flex flex-wrap items-start justify-between gap-3 p-4"
                      >
                        <div className="min-w-0 space-y-1">
                          <p className="flex items-center gap-2 text-sm font-medium">
                            <Truck
                              className="size-3.5 shrink-0 text-muted-foreground"
                              aria-hidden="true"
                            />
                            <span
                              className="truncate"
                              title={
                                order.contactName
                                  ? formatCustomerName(order.contactName)
                                  : undefined
                              }
                            >
                              {order.contactName ? formatCustomerName(order.contactName) : '—'}
                            </span>
                          </p>
                          <p className="flex flex-wrap items-center gap-x-1.5 text-xs text-muted-foreground">
                            <span className="font-mono whitespace-nowrap">
                              #{order.id.slice(0, 8).toUpperCase()}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>
                              {t('deliveredAt', {
                                date: formatDateTime(completedAt, { locale, month: 'short' }),
                              })}
                            </span>
                          </p>
                          <p className="break-words text-xs text-muted-foreground">
                            <span className="font-medium">{t('address')}:</span>{' '}
                            {order.deliveryAddress}
                          </p>
                          {order.deliveryDirections && (
                            <p className="break-words text-xs text-muted-foreground">
                              <span className="font-medium">{t('addressDirections')}:</span>{' '}
                              {order.deliveryDirections}
                            </p>
                          )}
                          {order.deliveryNotes && (
                            <p className="break-words text-xs text-muted-foreground">
                              <span className="font-medium">{t('deliveryInstructions')}:</span>{' '}
                              {order.deliveryNotes}
                            </p>
                          )}
                          <p className="text-xs text-muted-foreground">
                            {statusLabel(order.status)}
                          </p>
                        </div>
                        <div className="flex shrink-0 flex-col items-end gap-1.5">
                          <p className="text-xs text-muted-foreground">{t('earnedPerOrder')}</p>
                          <p className="font-mono text-sm font-semibold">
                            {formatMoney(order.deliveryFee ?? '0.00', { locale })}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {t('customerPaid')} ·{' '}
                            <span className="font-mono">
                              {formatMoney(order.total, { locale })}
                            </span>
                          </p>
                          <PaymentStatusBadge
                            status={order.paymentStatus}
                            method={order.paymentMethod}
                          />
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>
        )}
      </section>
      {confirmOrder && (
        <ConfirmationDialog
          open={confirmOrderId !== null}
          onOpenChange={(open) => {
            if (!open) setConfirmOrderId(null);
          }}
          title={t('confirmDeliveredTitle', { name: confirmName })}
          description={[
            t('confirmDeliveredDescription', {
              name: confirmName,
              orderId: confirmOrderShort,
              address: confirmAddress,
            }),
            ...(confirmDirections.length > 0
              ? [t('confirmDeliveredDirections', { directions: confirmDirections })]
              : []),
            ...(confirmInstructions.length > 0
              ? [t('confirmDeliveredInstructions', { instructions: confirmInstructions })]
              : []),
          ].join(' ')}
          onConfirm={() => markDelivered(confirmOrder.order.id)}
          cancelText={t('confirmDeliveredCancel')}
          confirmText={t('markDelivered')}
          confirmVariant="default"
        />
      )}
    </div>
  );
}
