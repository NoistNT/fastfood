'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { Clock, Loader2, MapPin, Phone, Truck } from 'lucide-react';

import { toast } from '@/modules/core/hooks/use-toast';
import { formatDateTime } from '@/lib/dates';
import { formatMoney, sumMoney } from '@/lib/money';
import { Button } from '@/modules/core/ui/button';
import { ConfirmationDialog } from '@/modules/core/ui/confirmation-dialog';
import { OrderStatusBadge } from '@/modules/orders/components/order-status-badge';
import { PaymentStatusBadge } from '@/modules/orders/components/payment-status-badge';
import { getNextStepBlockers } from '@/modules/orders/requirements';
import { ORDER_STATUS, type DashboardOrderView, type OrderStatus } from '@/modules/orders/types';
import { useOrderMutations } from '@/modules/orders/use-order-mutations';

interface DeliveryDashboardProps {
  orders: DashboardOrderView[];
}

const POLL_INTERVAL_MS = 15_000;

export function DeliveryDashboard({ orders }: DeliveryDashboardProps) {
  const t = useTranslations('Features.dashboard.delivery');
  const tRow = useTranslations('Features.dashboard.table.row');
  const locale = useLocale();
  const router = useRouter();
  const { deliveringId, markDelivered: runMarkDelivered } = useOrderMutations();
  const [confirmOrderId, setConfirmOrderId] = useState<string | null>(null);

  useEffect(() => {
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') router.refresh();
    }, POLL_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [router]);

  const active = useMemo(
    () =>
      orders.filter(
        ({ order }) =>
          order.status !== ORDER_STATUS.COMPLETED && order.status !== ORDER_STATUS.CANCELLED
      ),
    [orders]
  );
  const completed = useMemo(
    () => orders.filter(({ order }) => order.status === ORDER_STATUS.COMPLETED),
    [orders]
  );
  const totalEarned = useMemo(
    () => sumMoney(completed.map(({ order }) => order.deliveryFee)),
    [completed]
  );

  const markDelivered = async (orderId: string): Promise<boolean> => {
    const ok = await runMarkDelivered(orderId, t('markDeliveredFailed'));
    if (ok) toast({ description: t('markDeliveredSuccess') });
    return ok;
  };

  const statusLabel = (status: OrderStatus) => tRow(`status.${status}`);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{t('title')}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{t('description')}</p>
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
              onClick={() => router.refresh()}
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
                      <h3 className="truncate text-base font-semibold">
                        {order.contactName || '—'}
                      </h3>
                      <p className="mt-0.5 flex items-center gap-1 font-mono text-xs text-muted-foreground">
                        <Clock
                          className="size-3"
                          aria-hidden="true"
                        />
                        {formatDateTime(order.createdAt, {
                          locale,
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                        <span aria-hidden="true">·</span>#{order.id.slice(0, 6).toUpperCase()}
                      </p>
                    </div>
                    <OrderStatusBadge status={order.status} />
                  </div>

                  <dl className="mt-3 space-y-2 text-sm">
                    <div className="flex items-start gap-2">
                      <dt className="sr-only">{t('address')}</dt>
                      <MapPin
                        className="mt-0.5 size-4 shrink-0 text-primary"
                        aria-hidden="true"
                      />
                      <dd className="text-muted-foreground">{order.deliveryAddress || '—'}</dd>
                    </div>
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
                            className="font-mono text-sm hover:underline"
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
                    {order.notes && (
                      <div className="flex items-start gap-2">
                        <dt className="text-xs text-muted-foreground">{t('notes')}</dt>
                        <dd className="flex-1 text-xs text-muted-foreground">“{order.notes}”</dd>
                      </div>
                    )}
                  </dl>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t pt-3">
                    <div>
                      <p className="text-xs uppercase tracking-wide text-muted-foreground">
                        {t('deliveryFee')}
                      </p>
                      <p className="font-mono text-base font-semibold">
                        {hasFee
                          ? formatMoney(order.deliveryFee ?? '0.00')
                          : tRow('deliveryFeePending')}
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

      <div className="grid grid-cols-3 gap-2">
        <div className="rounded-xl border bg-card p-3">
          <p className="text-xs text-muted-foreground">{t('activeCount')}</p>
          <p className="mt-1 font-mono text-xl font-semibold">{active.length}</p>
        </div>
        <div className="rounded-xl border bg-card p-3">
          <p className="text-xs text-muted-foreground">{t('completedCount')}</p>
          <p className="mt-1 font-mono text-xl font-semibold">{completed.length}</p>
        </div>
        <div className="rounded-xl border bg-card p-3">
          <p className="text-xs text-muted-foreground">{t('totalEarned')}</p>
          <p className="mt-1 font-mono text-xl font-semibold text-success">
            {formatMoney(totalEarned)}
          </p>
        </div>
      </div>

      <section className="space-y-3">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
          {t('completedSection')}
        </h2>
        {completed.length === 0 ? (
          <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed bg-card/50 px-4 py-8 text-center">
            <p className="text-sm text-muted-foreground">{t('emptyCompleted')}</p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => router.refresh()}
            >
              {t('refresh')}
            </Button>
          </div>
        ) : (
          <ul className="divide-y overflow-hidden rounded-xl border bg-card">
            {completed.map(({ order }) => (
              <li
                key={order.id}
                className="flex flex-wrap items-start justify-between gap-3 p-4"
              >
                <div className="min-w-0 space-y-1">
                  <p className="flex items-center gap-2 text-sm font-medium">
                    <Truck
                      className="size-3.5 text-muted-foreground"
                      aria-hidden="true"
                    />
                    <span className="truncate">{order.contactName || '—'}</span>
                  </p>
                  <p className="font-mono text-xs text-muted-foreground">
                    #{order.id.slice(0, 6).toUpperCase()} ·{' '}
                    {formatDateTime(order.createdAt, { locale, month: 'short' })}
                  </p>
                  <p className="text-xs text-muted-foreground">{order.deliveryAddress}</p>
                  <p className="text-xs text-muted-foreground">{statusLabel(order.status)}</p>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1.5">
                  <p className="font-mono text-xs text-muted-foreground">{t('earnedPerOrder')}</p>
                  <p className="font-mono text-sm font-semibold">
                    {formatMoney(order.deliveryFee ?? '0.00')}
                  </p>
                  <PaymentStatusBadge
                    status={order.paymentStatus}
                    method={order.paymentMethod}
                  />
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
      <ConfirmationDialog
        open={confirmOrderId !== null}
        onOpenChange={(open) => {
          if (!open) setConfirmOrderId(null);
        }}
        title={t('confirmDeliveredTitle')}
        description={t('confirmDeliveredDescription')}
        onConfirm={() => {
          if (!confirmOrderId) return;
          void markDelivered(confirmOrderId).then((ok) => {
            if (ok) setConfirmOrderId(null);
          });
        }}
        isLoading={deliveringId !== null}
        cancelText={t('confirmDeliveredCancel')}
        confirmText={t('markDelivered')}
        confirmVariant="default"
      />
    </div>
  );
}
