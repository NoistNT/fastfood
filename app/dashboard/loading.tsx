import { getTranslations } from 'next-intl/server';

import { DashboardOverviewSkeleton } from '@/modules/core/ui/skeleton-components';

export default async function DashboardLoading() {
  const t = await getTranslations('Features.dashboard.loading');
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label={t('dashboard')}
    >
      <DashboardOverviewSkeleton />
    </div>
  );
}
