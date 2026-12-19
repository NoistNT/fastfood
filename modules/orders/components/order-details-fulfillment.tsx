'use client';

import type { OrderDetailsData } from '@/modules/orders/types';

import { useTranslations } from 'next-intl';
import { Truck, User } from 'lucide-react';

import { OrderMoneySummary } from '@/modules/orders/components/order-money-summary';

interface OrderDetailsFulfillmentProps {
  order: OrderDetailsData;
  isDelivery: boolean;
}

export function OrderDetailsFulfillment({ order, isDelivery }: OrderDetailsFulfillmentProps) {
  const t = useTranslations('Features.dashboard.details');

  return (
    <section className="space-y-2.5 rounded-xl border p-3">
      <h3 className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">
        <Truck
          className="size-3.5"
          aria-hidden="true"
        />
        {t('fulfillment')}
      </h3>
      <dl className="space-y-2 text-sm">
        <div className="flex items-start gap-2">
          <User
            className="mt-0.5 size-3.5 shrink-0 text-muted-foreground"
            aria-hidden="true"
          />
          <div className="min-w-0">
            <dt className="text-xs text-muted-foreground">{t('takenBy')}</dt>
            <dd>{order.takenBy?.name ?? '—'}</dd>
          </div>
        </div>
        {isDelivery && (
          <div className="flex items-start gap-2">
            <Truck
              className="mt-0.5 size-3.5 shrink-0 text-muted-foreground"
              aria-hidden="true"
            />
            <div className="min-w-0">
              <dt className="text-xs text-muted-foreground">{t('deliveryDriver')}</dt>
              <dd>{order.deliveredBy?.name ?? t('unassignedDriver')}</dd>
            </div>
          </div>
        )}
      </dl>
      <div className="border-t pt-2.5">
        <OrderMoneySummary
          subtotal={order.subtotal}
          deliveryFee={order.deliveryFee}
          total={order.total}
        />
      </div>
    </section>
  );
}
