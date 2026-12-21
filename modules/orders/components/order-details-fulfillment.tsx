'use client';

import type { OrderDetailsData } from '@/modules/orders/types';

import { useTranslations } from 'next-intl';
import { ShoppingBag, Truck } from 'lucide-react';

interface OrderDetailsFulfillmentProps {
  order: OrderDetailsData;
  isDelivery: boolean;
  showDeliveryDriver: boolean;
}

export function OrderDetailsFulfillment({
  order,
  isDelivery,
  showDeliveryDriver,
}: OrderDetailsFulfillmentProps) {
  const t = useTranslations('Features.dashboard.details');
  const FulfillmentIcon = isDelivery ? Truck : ShoppingBag;

  return (
    <section className="min-w-0 space-y-2 border-t border-border pt-3 sm:border-l sm:border-t-0 sm:pl-4 sm:pt-0">
      <h3 className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">
        <FulfillmentIcon
          className="size-3.5"
          aria-hidden="true"
        />
        {t('fulfillment')}
      </h3>
      <dl className="space-y-1.5 text-sm">
        <div>
          <dt className="text-xs text-muted-foreground">{t('takenBy')}</dt>
          <dd>{order.takenBy?.name ?? '—'}</dd>
        </div>
        {isDelivery && showDeliveryDriver && (
          <div>
            <dt className="text-xs text-muted-foreground">{t('deliveryDriver')}</dt>
            <dd>{order.deliveredBy?.name ?? t('unassignedDriver')}</dd>
          </div>
        )}
      </dl>
    </section>
  );
}
