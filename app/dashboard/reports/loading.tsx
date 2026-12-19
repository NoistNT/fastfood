import { getTranslations } from 'next-intl/server';

import { ReportsPageSkeleton } from '@/modules/core/ui/skeleton-components/reports';

export default async function ReportsLoading() {
  const t = await getTranslations('Features.dashboard.loading');
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label={t('reports')}
    >
      <ReportsPageSkeleton />
    </div>
  );
}
