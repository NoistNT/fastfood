'use client';

import type { OrderStatus } from '@/modules/orders/types';

import { useTranslations } from 'next-intl';

import { cn } from '@/lib/utils';
import { Badge } from '@/modules/core/ui/badge';
import { ORDER_STATUS_PRESENTATION } from '@/modules/orders/status-presentation';

export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  const t = useTranslations('Features.dashboard.table.row');
  const presentation = ORDER_STATUS_PRESENTATION[status];

  return (
    <Badge
      variant={presentation.badgeVariant}
      className={cn('gap-1.5', presentation.chipClass)}
    >
      <span
        aria-hidden="true"
        className={cn('size-1.5 shrink-0 rounded-full', presentation.dotClass)}
      />
      {t(presentation.labelKey)}
    </Badge>
  );
}
