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
    <div
      data-intake-shell
      className="flex min-h-0 flex-1 flex-col"
    >
      <div className="mx-auto flex min-h-0 w-full max-w-3xl flex-1 flex-col">
        <div className="mb-4 shrink-0">
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            {t('eyebrow')}
          </p>
          <h1 className="text-2xl font-semibold tracking-tight">{t('title')}</h1>
        </div>
        {/* Separate from the shell boundary so retry resets only the intake form. */}
        <ErrorBoundary>
          <OrderIntakeForm products={products} />
        </ErrorBoundary>
      </div>
    </div>
  );
}
