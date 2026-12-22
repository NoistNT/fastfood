'use client';

import type { OrderDetailsData } from '@/modules/orders/types';

import { useTranslations } from 'next-intl';
import { Truck, User } from 'lucide-react';

interface OrderDetailsHandoffProps {
  order: OrderDetailsData;
  isDelivery: boolean;
  showDeliveryDriver: boolean;
}

/** Shared muted-rail shell classes for the handoff and delivery-setup sections. */
export const HANDOFF_RAIL_CLASS =
  'min-w-0 border-t border-border bg-muted/30 px-4 py-4 sm:border-t-0 sm:border-l sm:px-6 sm:py-5';

/** Shared uppercase rail section-heading classes. */
export const HANDOFF_RAIL_HEADING_CLASS =
  'flex items-center gap-1.5 text-xs font-medium tracking-wide text-muted-foreground uppercase';

/** Muted handoff rail: destination/address/phone and assignees with explicit labels for each note kind. */
export function OrderDetailsHandoff({
  order,
  isDelivery,
  showDeliveryDriver,
}: OrderDetailsHandoffProps) {
  const t = useTranslations('Features.dashboard.details');
  const phoneHref = order.contactPhone.replace(/[^\d+]/g, '');
  const HeadingIcon = isDelivery ? Truck : User;

  return (
    <section
      aria-label={isDelivery ? t('deliveryTo') : t('contact')}
      className={HANDOFF_RAIL_CLASS}
    >
      <h3 className={HANDOFF_RAIL_HEADING_CLASS}>
        <HeadingIcon
          className="size-3.5"
          aria-hidden="true"
        />
        {isDelivery ? t('deliveryTo') : t('contact')}
      </h3>
      <dl className="mt-3 space-y-3 text-sm">
        {isDelivery && (
          <div>
            <dt className="text-xs text-muted-foreground">{t('deliveryAddress')}</dt>
            <dd className="mt-0.5 break-words font-medium">{order.deliveryAddress || '—'}</dd>
          </div>
        )}
        {isDelivery && order.deliveryDirections && (
          <div>
            <dt className="text-xs text-muted-foreground">{t('deliveryDirections')}</dt>
            <dd className="mt-0.5 break-words">{order.deliveryDirections}</dd>
          </div>
        )}
        {isDelivery && order.deliveryNotes && (
          <div>
            <dt className="text-xs text-muted-foreground">{t('deliveryInstructions')}</dt>
            <dd className="mt-0.5 break-words">{order.deliveryNotes}</dd>
          </div>
        )}
        <div>
          <dt className="text-xs text-muted-foreground">{t('phone')}</dt>
          <dd className="mt-0.5">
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
        <div>
          <dt className="text-xs text-muted-foreground">{t('takenBy')}</dt>
          <dd className="mt-0.5">{order.takenBy?.name ?? '—'}</dd>
        </div>
        {isDelivery && showDeliveryDriver && (
          <div>
            <dt className="text-xs text-muted-foreground">{t('deliveryDriver')}</dt>
            <dd className="mt-0.5">{order.deliveredBy?.name ?? t('unassignedDriver')}</dd>
          </div>
        )}
      </dl>
    </section>
  );
}
