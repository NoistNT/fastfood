import { getTranslations } from 'next-intl/server';

import { InventoryPageSkeleton } from '@/modules/core/ui/skeleton-components/inventory';

export default async function InventoryLoading() {
  const t = await getTranslations('Features.dashboard.loading');
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label={t('inventory')}
    >
      <InventoryPageSkeleton />
    </div>
  );
}
