import { getTranslations } from 'next-intl/server';

import { OrderHistoryPageSkeleton } from '@/modules/core/ui/skeleton-components/orders';

export default async function OrderHistoryLoading() {
  const t = await getTranslations('Features.dashboard.orders');

  return (
    <div
      role="status"
      aria-busy="true"
      aria-label={t('orderHistoryLoading')}
    >
      <OrderHistoryPageSkeleton />
    </div>
  );
}
