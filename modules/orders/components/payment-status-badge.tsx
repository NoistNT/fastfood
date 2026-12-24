'use client';

import { useTranslations } from 'next-intl';

import { cn } from '@/lib/utils';
import { Badge } from '@/modules/core/ui/badge';
import { STATUS_CHIP_DOT_CLASS } from '@/modules/orders/status-presentation';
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
    <Badge
      variant="outline"
      className={cn(
        'gap-1.5 text-foreground',
        isPaid
          ? 'border-success/40 bg-success/10 dark:border-success/35 dark:bg-success/15'
          : 'border-warning/40 bg-warning/10 dark:border-warning/35 dark:bg-warning/15'
      )}
    >
      <span
        aria-hidden="true"
        className={cn(STATUS_CHIP_DOT_CLASS, isPaid ? 'bg-success' : 'bg-warning')}
      />
      {isPaid && method ? `${tStatus(status)} · ${tMethod(method)}` : tStatus(status)}
    </Badge>
  );
}
