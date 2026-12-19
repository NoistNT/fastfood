import { getTranslations } from 'next-intl/server';

import { ErrorBoundary } from '@/modules/core/components/error-boundary';
import OrderIntakeForm from '@/modules/dashboard/components/order-intake-form';
import { listProducts } from '@/modules/products/catalog';

export default async function NewOrderPage() {
  const t = await getTranslations('Features.dashboard.intake');
  const products = (await listProducts())
    .filter((product) => product.available !== false)
    .map(({ id, name, price }) => ({ id, name, price }));

  return (
    <div className="flex h-full flex-1 flex-col">
      <div className="mb-5 flex items-center justify-between">
        <h1 className="text-2xl font-semibold tracking-tight">{t('title')}</h1>
      </div>
      <div className="rounded-xl border bg-card p-4 sm:p-6">
        {/* Separate from the shell boundary so retry resets only the intake form. */}
        <ErrorBoundary>
          <OrderIntakeForm products={products} />
        </ErrorBoundary>
      </div>
    </div>
  );
}
