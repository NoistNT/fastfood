import { getTranslations } from 'next-intl/server';

import { CustomersPageSkeleton } from '@/modules/core/ui/skeleton-components/customers';

export default async function CustomersLoading() {
  const t = await getTranslations('Features.dashboard.loading');
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label={t('customers')}
    >
      <CustomersPageSkeleton />
    </div>
  );
}
