import { getTranslations } from 'next-intl/server';

import { StaffPageSkeleton } from '@/modules/core/ui/skeleton-components/staff';

export default async function StaffLoading() {
  const t = await getTranslations('Features.dashboard.loading');
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label={t('staff')}
    >
      <StaffPageSkeleton />
    </div>
  );
}
