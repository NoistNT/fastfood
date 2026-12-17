'use client';

import { useTranslations } from 'next-intl';

import { Badge } from '@/modules/core/ui/badge';
import { PAYMENT_STATUS, type PaymentMethod, type PaymentStatus } from '@/modules/orders/types';

interface PaymentStatusBadgeProps {
  status: PaymentStatus;
  method: PaymentMethod;
}

export function PaymentStatusBadge({ status, method }: PaymentStatusBadgeProps) {
  const tStatus = useTranslations('Features.dashboard.table.row.paymentStatus');
  const tMethod = useTranslations('Features.dashboard.table.row.paymentMethod');

  return (
    <Badge variant={status === PAYMENT_STATUS.PAID ? 'success' : 'secondary'}>
      {tStatus(status)} · {tMethod(method)}
    </Badge>
  );
}
