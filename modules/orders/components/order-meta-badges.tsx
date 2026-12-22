'use client';

import type { LucideIcon } from 'lucide-react';

import { MapPin, MessageSquareText, MoreHorizontal, Phone, ShoppingBag, Store } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { cn } from '@/lib/utils';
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

function OrderMetaLabel({
  icon: Icon,
  label,
  className,
}: {
  icon: LucideIcon;
  label: string;
  className?: string;
}) {
  return (
    <span className={cn('inline-flex items-center gap-1 text-xs text-muted-foreground', className)}>
      <Icon
        className="size-3 shrink-0"
        aria-hidden="true"
      />
      {label}
    </span>
  );
}

/** Quiet inline source label for order card/details meta lines (not a chip). */
export function OrderSourceMeta({
  source,
  className,
}: {
  source: OrderSource;
  className?: string;
}) {
  const t = useTranslations('Features.dashboard.table.row.source');
  const Icon = sourceIcons[source] ?? MoreHorizontal;

  return (
    <OrderMetaLabel
      icon={Icon}
      label={t(source)}
      className={className}
    />
  );
}

/** Quiet inline pickup/delivery label for order card/details meta lines (not a chip). */
export function OrderTypeMeta({
  orderType,
  className,
}: {
  orderType: OrderType;
  className?: string;
}) {
  const t = useTranslations('Features.dashboard.table.row.type');
  const Icon = orderType === ORDER_TYPE.DELIVERY ? MapPin : ShoppingBag;

  return (
    <OrderMetaLabel
      icon={Icon}
      label={t(orderType)}
      className={className}
    />
  );
}
