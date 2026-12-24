'use client';

import type { OrderStatus } from '@/modules/orders/types';

import { useTranslations } from 'next-intl';

import { cn } from '@/lib/utils';
import { Badge } from '@/modules/core/ui/badge';
import {
  ORDER_STATUS_PRESENTATION,
  STATUS_CHIP_DOT_CLASS,
} from '@/modules/orders/status-presentation';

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
        className={cn(STATUS_CHIP_DOT_CLASS, presentation.dotClass)}
      />
      {t(presentation.labelKey)}
    </Badge>
  );
}
