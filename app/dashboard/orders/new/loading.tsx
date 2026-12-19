import { getTranslations } from 'next-intl/server';

import { OrderIntakeSkeleton } from '@/modules/core/ui/skeleton-components/orders';

export default async function NewOrderLoading() {
  const t = await getTranslations('Features.dashboard.intake');

  return (
    <div
      role="status"
      aria-busy="true"
    >
      <p className="sr-only">{t('loadingMessage')}</p>
      <div aria-hidden="true">
        <OrderIntakeSkeleton />
      </div>
    </div>
  );
}
