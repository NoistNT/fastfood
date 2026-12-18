import { getTranslations } from 'next-intl/server';

import { DataTableSkeleton } from '@/modules/core/ui/skeleton-components';

export default async function OrderHistoryLoading() {
  const t = await getTranslations('Features.dashboard.loading');

  return (
    <div
      role="status"
      aria-busy="true"
      aria-label={t('orders')}
    >
      <DataTableSkeleton
        rows={8}
        columns={7}
      />
    </div>
  );
}
