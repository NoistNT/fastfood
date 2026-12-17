'use client';

import { useTranslations } from 'next-intl';

import { Badge } from '@/modules/core/ui/badge';
import { ORDER_STATUS, type OrderStatus } from '@/modules/orders/types';

const statusVariants: Record<
  OrderStatus,
  'warning' | 'info' | 'default' | 'success' | 'destructive'
> = {
  [ORDER_STATUS.PENDING]: 'warning',
  [ORDER_STATUS.PREPARING]: 'info',
  [ORDER_STATUS.READY]: 'default',
  [ORDER_STATUS.COMPLETED]: 'success',
  [ORDER_STATUS.CANCELLED]: 'destructive',
};

export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  const t = useTranslations('Features.dashboard.table.row');

  return <Badge variant={statusVariants[status]}>{t(`status.${status}`)}</Badge>;
}
