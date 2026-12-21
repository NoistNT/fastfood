'use client';

import type { OrderDetailsData } from '@/modules/orders/types';

import { useTranslations } from 'next-intl';
import { User } from 'lucide-react';

interface OrderDetailsContactProps {
  order: OrderDetailsData;
  isDelivery: boolean;
}

export function OrderDetailsContact({ order, isDelivery }: OrderDetailsContactProps) {
  const t = useTranslations('Features.dashboard.details');
  const phoneHref = order.contactPhone.replace(/[^\d+]/g, '');

  return (
    <section className="min-w-0 space-y-2 sm:pr-4">
      <h3 className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">
        <User
          className="size-3.5"
          aria-hidden="true"
        />
        {t('contact')}
      </h3>
      <dl className="space-y-1.5 text-sm">
        <div>
          <dt className="text-xs text-muted-foreground">{t('phone')}</dt>
          <dd>
            {order.contactPhone ? (
              <a
                href={`tel:${phoneHref}`}
                className="inline-flex break-all font-mono text-xs text-primary underline-offset-4 hover:underline"
              >
                {order.contactPhone}
              </a>
            ) : (
              <span className="font-mono text-xs text-muted-foreground">—</span>
            )}
          </dd>
        </div>
        {isDelivery && (
          <div>
            <dt className="text-xs text-muted-foreground">{t('deliveryAddress')}</dt>
            <dd className="break-words">{order.deliveryAddress || '—'}</dd>
          </div>
        )}
        {isDelivery && order.deliveryDirections && (
          <div>
            <dt className="text-xs text-muted-foreground">{t('deliveryDirections')}</dt>
            <dd className="break-words">{order.deliveryDirections}</dd>
          </div>
        )}
        {isDelivery && order.deliveryNotes && (
          <div>
            <dt className="text-xs text-muted-foreground">{t('deliveryInstructions')}</dt>
            <dd className="break-words">{order.deliveryNotes}</dd>
          </div>
        )}
        {order.notes && (
          <div>
            <dt className="text-xs text-muted-foreground">{t('notes')}</dt>
            <dd className="break-words">{order.notes}</dd>
          </div>
        )}
      </dl>
    </section>
  );
}
