import { getTranslations } from 'next-intl/server';

import { ProductsPageSkeleton } from '@/modules/core/ui/skeleton-components/products';

export default async function ProductsLoading() {
  const t = await getTranslations('Features.dashboard.loading');
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label={t('products')}
    >
      <ProductsPageSkeleton />
    </div>
  );
}
