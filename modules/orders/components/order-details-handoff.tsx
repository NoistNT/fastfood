'use client';

import type { OrderDetailsData } from '@/modules/orders/types';

import { useTranslations } from 'next-intl';
import { Phone, ShoppingBag, Truck } from 'lucide-react';

interface OrderDetailsHandoffProps {
  order: OrderDetailsData;
  isDelivery: boolean;
  showDeliveryDriver: boolean;
}

/** Draft rail section heading: small uppercase, semibold, wide tracking. */
export const RAIL_HEADING_CLASS =
  'flex items-center gap-1.5 text-[0.72rem] font-semibold uppercase tracking-[0.055em] text-muted-foreground';

/** Compact handoff block, draft-style: destination/contact with inline assignee and icon phone link. */
export function OrderDetailsHandoff({
  order,
  isDelivery,
  showDeliveryDriver,
}: OrderDetailsHandoffProps) {
  const t = useTranslations('Features.dashboard.details');
  const phoneHref = order.contactPhone.replace(/[^\d+]/g, '');
  const HeadingIcon = isDelivery ? Truck : ShoppingBag;

  return (
    <section
      aria-label={isDelivery ? t('deliveryTo') : t('contact')}
      className="min-w-0"
    >
      <h3 className={RAIL_HEADING_CLASS}>
        <HeadingIcon
          className="size-3.5"
          aria-hidden="true"
        />
        {isDelivery ? t('deliveryTo') : t('contact')}
      </h3>
      <dl>
        {isDelivery && (
          <div className="mt-[7px]">
            <dt className="sr-only">{t('deliveryAddress')}</dt>
            <dd className="text-[0.86rem] leading-[1.38] font-medium break-words">
              {order.deliveryAddress || '—'}
            </dd>
          </div>
        )}
        {isDelivery && order.deliveryDirections && (
          <div className="mt-1.5">
            <dt className="text-[0.72rem] text-muted-foreground">{t('deliveryDirections')}</dt>
            <dd className="mt-0.5 text-[0.78rem] leading-[1.4] break-words text-muted-foreground">
              {order.deliveryDirections}
            </dd>
          </div>
        )}
        {isDelivery && order.deliveryNotes && (
          <div className="mt-1.5">
            <dt className="text-[0.72rem] text-muted-foreground">{t('deliveryInstructions')}</dt>
            <dd className="mt-0.5 text-[0.78rem] leading-[1.4] break-words text-muted-foreground">
              {order.deliveryNotes}
            </dd>
          </div>
        )}
        <div className="mt-2">
          <dt className="sr-only">{t('phone')}</dt>
          <dd>
            {order.contactPhone ? (
              <a
                href={`tel:${phoneHref}`}
                className="inline-flex items-center gap-1.5 font-mono text-[0.78rem] font-medium break-all text-primary underline-offset-4 hover:underline"
              >
                <Phone
                  className="size-3 shrink-0"
                  aria-hidden="true"
                />
                {order.contactPhone}
              </a>
            ) : (
              <span className="inline-flex items-center gap-1.5 font-mono text-xs text-muted-foreground">
                <Phone
                  className="size-3 shrink-0"
                  aria-hidden="true"
                />
                —
              </span>
            )}
          </dd>
        </div>
        <div className="mt-2 text-[0.76rem]">
          <dt className="inline text-muted-foreground">{t('takenBy')} </dt>
          <dd className="inline font-medium text-foreground/85">{order.takenBy?.name ?? '—'}</dd>
        </div>
        {isDelivery && showDeliveryDriver && (
          <div className="mt-1.5 text-[0.76rem]">
            <dt className="inline text-muted-foreground">{t('deliveryDriver')} </dt>
            <dd className="inline font-medium text-foreground/85">
              {order.deliveredBy?.name ?? t('unassignedDriver')}
            </dd>
          </div>
        )}
      </dl>
    </section>
  );
}
