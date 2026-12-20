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
