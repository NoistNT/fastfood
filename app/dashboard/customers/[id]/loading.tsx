import { getTranslations } from 'next-intl/server';

import { CustomerDetailSkeleton } from '@/modules/core/ui/skeleton-components/customers';

export default async function CustomerDetailLoading() {
  const t = await getTranslations('Features.dashboard.loading');

  return (
    <div
      role="status"
      aria-busy="true"
      aria-label={t('customerDetail')}
    >
      <CustomerDetailSkeleton />
    </div>
  );
}
