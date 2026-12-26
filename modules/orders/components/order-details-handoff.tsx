'use client';

import type { OrderDetailsData } from '@/modules/orders/types';

import { useTranslations } from 'next-intl';
import { Phone, ShoppingBag, Truck } from 'lucide-react';

import { OrderDetailsCopyButton } from '@/modules/orders/components/order-details-copy-button';

interface OrderDetailsHandoffProps {
  order: OrderDetailsData;
  isDelivery: boolean;
}

/** Shared section eyebrow typography for ledger, rail, and activity headings. */
export const DETAIL_SECTION_HEADING_TEXT_CLASS =
  'text-xs font-semibold uppercase tracking-wider text-muted-foreground';
export const DETAIL_SECTION_HEADING_CLASS = `flex items-center gap-1.5 ${DETAIL_SECTION_HEADING_TEXT_CLASS}`;

/** Compact handoff block: destination/contact with copy actions, labeled snapshot rows, and assignees. */
export function OrderDetailsHandoff({ order, isDelivery }: OrderDetailsHandoffProps) {
  const t = useTranslations('Features.dashboard.details');
  const phoneHref = order.contactPhone.replace(/[^\d+]/g, '');
  const HeadingIcon = isDelivery ? Truck : ShoppingBag;
  const deliveryDriver = isDelivery ? order.deliveredBy : null;

  return (
    <section
      aria-label={isDelivery ? t('deliveryTo') : t('contact')}
      className="min-w-0"
    >
      <h3 className={DETAIL_SECTION_HEADING_CLASS}>
        <HeadingIcon
          className="size-3.5"
          aria-hidden="true"
        />
        {isDelivery ? t('deliveryTo') : t('contact')}
      </h3>
      <dl>
        {isDelivery && (
          <div className="mt-2">
            <dt className="text-xs text-muted-foreground">{t('deliveryAddress')}</dt>
            <dd className="mt-0.5 text-xs leading-snug font-medium break-words">
              {order.deliveryAddress || '—'}
            </dd>
            {order.deliveryAddress && (
              <dd className="mt-1">
                <OrderDetailsCopyButton
                  value={order.deliveryAddress}
                  label={t('copyAddress')}
                  showLabel
                />
              </dd>
            )}
          </div>
        )}
        {isDelivery && order.deliveryDirections && (
          <div className="mt-2">
            <dt className="text-xs text-muted-foreground">{t('deliveryDirections')}</dt>
            <dd className="mt-0.5 text-xs leading-snug break-words text-muted-foreground">
              {order.deliveryDirections}
            </dd>
          </div>
        )}
        {isDelivery && order.deliveryNotes && (
          <div className="mt-2">
            <dt className="text-xs text-muted-foreground">{t('deliveryInstructions')}</dt>
            <dd className="mt-0.5 text-xs leading-snug break-words text-muted-foreground">
              {order.deliveryNotes}
            </dd>
          </div>
        )}
        <div className="mt-2">
          <dt className="text-xs text-muted-foreground">{t('phone')}</dt>
          <dd className="mt-0.5 flex items-center gap-1">
            {order.contactPhone ? (
              <>
                <a
                  href={`tel:${phoneHref}`}
                  className="inline-flex items-center gap-1.5 font-mono text-xs font-medium break-all text-link underline-offset-4 hover:underline"
                >
                  <Phone
                    className="size-3 shrink-0"
                    aria-hidden="true"
                  />
                  {order.contactPhone}
                </a>
                <OrderDetailsCopyButton
                  value={order.contactPhone}
                  label={t('copyPhone')}
                />
              </>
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
        <div className="mt-2 text-xs">
          <dt className="inline text-muted-foreground">{t('takenBy')} </dt>
          <dd className="inline font-medium text-foreground/85">{order.takenBy?.name ?? '—'}</dd>
        </div>
        {deliveryDriver && (
          <div className="mt-1.5 text-xs">
            <dt className="inline text-muted-foreground">{t('deliveryDriver')} </dt>
            <dd className="inline font-medium text-foreground/85">{deliveryDriver.name}</dd>
          </div>
        )}
      </dl>
    </section>
  );
}
