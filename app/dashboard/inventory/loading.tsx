import { getTranslations } from 'next-intl/server';

import { TableSkeleton } from '@/modules/core/ui/skeleton-components';

export default async function InventoryLoading() {
  const t = await getTranslations('Features.dashboard.loading');
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label={t('inventory')}
    >
      <TableSkeleton
        rows={8}
        columns={5}
      />
    </div>
  );
}
