'use client';

import { MapPin, MessageSquareText, MoreHorizontal, Phone, ShoppingBag, Store } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Badge } from '@/modules/core/ui/badge';
import { ORDER_TYPE, type OrderSource, type OrderType } from '@/modules/orders/types';

const sourceIcons = {
  phone: Phone,
  text: MessageSquareText,
  walk_in: Store,
  other: MoreHorizontal,
} as const;

export function OrderSourceBadge({ source }: { source: OrderSource }) {
  const t = useTranslations('Features.dashboard.table.row.source');
  const Icon = sourceIcons[source] ?? MoreHorizontal;

  return (
    <Badge
      variant="secondary"
      title={t(source)}
    >
      <Icon aria-hidden="true" />
      {t(source)}
    </Badge>
  );
}

export function OrderTypeBadge({ orderType }: { orderType: OrderType }) {
  const t = useTranslations('Features.dashboard.table.row.type');
  const Icon = orderType === ORDER_TYPE.DELIVERY ? MapPin : ShoppingBag;

  return (
    <Badge variant="outline">
      <Icon aria-hidden="true" />
      {t(orderType)}
    </Badge>
  );
}

/** Quiet inline source label for order card/details meta lines (not a chip). */
export function OrderSourceMeta({ source }: { source: OrderSource }) {
  const t = useTranslations('Features.dashboard.table.row.source');
  const Icon = sourceIcons[source] ?? MoreHorizontal;

  return (
    <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
      <Icon
        className="size-3 shrink-0"
        aria-hidden="true"
      />
      {t(source)}
    </span>
  );
}

/** Quiet inline pickup/delivery label for order card/details meta lines (not a chip). */
export function OrderTypeMeta({ orderType }: { orderType: OrderType }) {
  const t = useTranslations('Features.dashboard.table.row.type');
  const Icon = orderType === ORDER_TYPE.DELIVERY ? MapPin : ShoppingBag;

  return (
    <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
      <Icon
        className="size-3 shrink-0"
        aria-hidden="true"
      />
      {t(orderType)}
    </span>
  );
}
