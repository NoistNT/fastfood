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
    <div className="-mx-4 -mb-4 flex h-[calc(100%+1rem)] min-h-0 w-[calc(100%+2rem)] max-w-none flex-col px-4 sm:-mx-6 sm:-mb-6 sm:h-[calc(100%+1.5rem)] sm:w-[calc(100%+3rem)] sm:px-6">
      <div className="mx-auto flex min-h-0 w-full max-w-3xl flex-1 flex-col">
        <div className="mb-4 shrink-0">
          <p className="font-mono text-xs uppercase tracking-wide text-muted-foreground">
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
