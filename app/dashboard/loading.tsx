import { getTranslations } from 'next-intl/server';

import { isDeliveryOnlyRole } from '@/lib/auth/roles';
import { getSession } from '@/lib/auth/session';
import { DashboardOverviewSkeleton } from '@/modules/core/ui/skeleton-components/dashboard';
import { DeliveryBoardSkeleton } from '@/modules/core/ui/skeleton-components/delivery';

export default async function DashboardLoading() {
  const [t, session] = await Promise.all([
    getTranslations('Features.dashboard.loading'),
    getSession(),
  ]);
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label={t('dashboard')}
    >
      {session && isDeliveryOnlyRole(session.roles) ? (
        <DeliveryBoardSkeleton />
      ) : (
        <DashboardOverviewSkeleton />
      )}
    </div>
  );
}
