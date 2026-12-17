import { getTranslations } from 'next-intl/server';

import { DashboardCardSkeleton } from '@/modules/core/ui/skeleton-components';

export default async function DashboardLoading() {
  const t = await getTranslations('Features.dashboard.loading');
  return (
    <div
      className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
      role="status"
      aria-busy="true"
      aria-label={t('dashboard')}
    >
      {Array.from({ length: 4 }).map((_, i) => (
        <DashboardCardSkeleton key={i} />
      ))}
    </div>
  );
}
