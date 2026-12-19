import { getTranslations } from 'next-intl/server';

import { OrdersBoardSkeleton } from '@/modules/core/ui/skeleton-components/orders';

export default async function OrdersLoading() {
  const t = await getTranslations('Features.dashboard.loading');
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label={t('orders')}
    >
      <OrdersBoardSkeleton />
    </div>
  );
}
