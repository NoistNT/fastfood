'use client';

import type { OrderDetailsData } from '@/modules/orders/types';

import { useTranslations } from 'next-intl';
import { MapPin, MessageSquareText, Phone, User } from 'lucide-react';

interface OrderDetailsContactProps {
  order: OrderDetailsData;
  isDelivery: boolean;
}

export function OrderDetailsContact({ order, isDelivery }: OrderDetailsContactProps) {
  const t = useTranslations('Features.dashboard.details');

  return (
    <section className="space-y-2.5 rounded-xl border p-3">
      <h3 className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">
        <User
          className="size-3.5"
          aria-hidden="true"
        />
        {t('contact')}
      </h3>
      <dl className="space-y-2 text-sm">
        <div className="flex items-start gap-2">
          <Phone
            className="mt-0.5 size-3.5 shrink-0 text-muted-foreground"
            aria-hidden="true"
          />
          <div className="min-w-0">
            <dt className="text-xs text-muted-foreground">{t('phone')}</dt>
            <dd className="break-all font-mono text-xs">{order.contactPhone || '—'}</dd>
          </div>
        </div>
        {isDelivery && (
          <div className="flex items-start gap-2">
            <MapPin
              className="mt-0.5 size-3.5 shrink-0 text-muted-foreground"
              aria-hidden="true"
            />
            <div className="min-w-0">
              <dt className="text-xs text-muted-foreground">{t('deliveryAddress')}</dt>
              <dd>{order.deliveryAddress || '—'}</dd>
            </div>
          </div>
        )}
        {order.notes && (
          <div className="flex items-start gap-2">
            <MessageSquareText
              className="mt-0.5 size-3.5 shrink-0 text-muted-foreground"
              aria-hidden="true"
            />
            <div className="min-w-0">
              <dt className="text-xs text-muted-foreground">{t('notes')}</dt>
              <dd>{order.notes}</dd>
            </div>
          </div>
        )}
      </dl>
    </section>
  );
}
