'use client';

import type { OrderDetailsData } from '@/modules/orders/types';

import { useTranslations } from 'next-intl';
import { Phone, Truck, User } from 'lucide-react';

import { formatPhoneNumber } from '@/lib/phone';
import { cn } from '@/lib/utils';
import { OrderDetailsCopyButton } from '@/modules/orders/components/order-details-copy-button';

interface OrderDetailsHandoffProps {
  order: OrderDetailsData;
  isDelivery: boolean;
}

/** Shared section eyebrow typography for ledger, rail, and activity headings. */
export const DETAIL_SECTION_HEADING_TEXT_CLASS =
  'text-xs font-semibold uppercase tracking-wider text-muted-foreground';
export const DETAIL_SECTION_HEADING_CLASS = `flex items-center gap-1.5 ${DETAIL_SECTION_HEADING_TEXT_CLASS}`;

const COPY_ICON_TOUCH_CLASS = '-my-3 -mr-2.5 size-11 shrink-0';

/** Delivery destination plus customer contact and handoff facts. */
export function OrderDetailsHandoff({ order, isDelivery }: OrderDetailsHandoffProps) {
  const t = useTranslations('Features.dashboard.details');
  const phoneHref = order.contactPhone.replace(/[^\d+]/g, '');
  const formattedPhone = formatPhoneNumber(order.contactPhone);
  const deliveryDriver = isDelivery ? order.deliveredBy : null;

  const contactSection = (
    <section
      aria-label={t('contactAndHandoff')}
      className={cn('min-w-0', isDelivery && 'mt-3.5 border-t border-border/75 pt-3.5')}
    >
      <h3 className={DETAIL_SECTION_HEADING_CLASS}>
        <User
          className="size-3.5"
          aria-hidden="true"
        />
        {t('contactAndHandoff')}
      </h3>
      <dl>
        <div className="mt-2">
          <dt className="text-xs text-muted-foreground">{t('phone')}</dt>
          <dd className="mt-0.5 flex items-center gap-1">
            {order.contactPhone ? (
              <>
                <a
                  href={`tel:${phoneHref}`}
                  className="inline-flex items-center gap-1.5 font-mono text-sm leading-snug font-semibold break-all text-link underline-offset-4 hover:underline"
                >
                  <Phone
                    className="size-3.5 shrink-0"
                    aria-hidden="true"
                  />
                  {formattedPhone}
                </a>
                <OrderDetailsCopyButton
                  value={order.contactPhone}
                  label={t('copyPhone')}
                  className={COPY_ICON_TOUCH_CLASS}
                />
              </>
            ) : (
              <span className="inline-flex items-center gap-1.5 font-mono text-sm text-muted-foreground">
                <Phone
                  className="size-3.5 shrink-0"
                  aria-hidden="true"
                />
                —
              </span>
            )}
          </dd>
        </div>
      </dl>
      <dl className={cn('mt-2.5 grid gap-x-3 gap-y-2', isDelivery ? 'grid-cols-2' : 'grid-cols-1')}>
        <div className="min-w-0">
          <dt className="text-xs text-muted-foreground">{t('takenBy')}</dt>
          <dd className="mt-0.5 text-sm leading-snug font-medium break-words text-foreground">
            {order.takenBy?.name ?? '—'}
          </dd>
        </div>
        {isDelivery && (
          <div className="min-w-0">
            <dt className="text-xs text-muted-foreground">{t('deliveryDriver')}</dt>
            <dd
              className={cn(
                'mt-0.5 text-sm leading-snug font-medium break-words',
                deliveryDriver ? 'text-foreground' : 'text-muted-foreground italic'
              )}
            >
              {deliveryDriver ? deliveryDriver.name : t('unassignedDriver')}
            </dd>
          </div>
        )}
      </dl>
    </section>
  );

  if (!isDelivery) return contactSection;

  return (
    <>
      <section
        aria-label={t('deliveryTo')}
        className="min-w-0"
      >
        <h3 className={DETAIL_SECTION_HEADING_CLASS}>
          <Truck
            className="size-3.5"
            aria-hidden="true"
          />
          {t('deliveryTo')}
        </h3>
        <dl>
          <div className="mt-2">
            <dt className="text-xs text-muted-foreground">{t('deliveryAddress')}</dt>
            <dd className="mt-1 flex items-start justify-between gap-1">
              <span className="min-w-0 text-base leading-5 font-semibold tracking-tight break-words text-foreground">
                {order.deliveryAddress || '—'}
              </span>
              {order.deliveryAddress && (
                <OrderDetailsCopyButton
                  value={order.deliveryAddress}
                  label={t('copyAddress')}
                  className={COPY_ICON_TOUCH_CLASS}
                />
              )}
            </dd>
          </div>
          {order.deliveryDirections && (
            <div className="mt-2">
              <dt className="text-xs text-muted-foreground">{t('deliveryDirections')}</dt>
              <dd className="mt-0.5 text-sm leading-snug font-medium break-words text-foreground">
                {order.deliveryDirections}
              </dd>
            </div>
          )}
        </dl>
      </section>
      {contactSection}
    </>
  );
}
