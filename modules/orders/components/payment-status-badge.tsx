'use client';

import { useTranslations } from 'next-intl';

import { Badge } from '@/modules/core/ui/badge';
import { PAYMENT_STATUS, type PaymentMethod, type PaymentStatus } from '@/modules/orders/types';

interface PaymentStatusBadgeProps {
  status: PaymentStatus;
  method?: PaymentMethod | null;
}

export function PaymentStatusBadge({ status, method }: PaymentStatusBadgeProps) {
  const tStatus = useTranslations('Features.dashboard.table.row.paymentStatus');
  const tMethod = useTranslations('Features.dashboard.table.row.paymentMethod');
  const isPaid = status === PAYMENT_STATUS.PAID;

  return (
    <Badge variant={isPaid ? 'success' : 'secondary'}>
      {isPaid && method ? `${tStatus(status)} · ${tMethod(method)}` : tStatus(status)}
    </Badge>
  );
}
