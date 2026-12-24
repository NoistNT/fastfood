import { getTranslations } from 'next-intl/server';
import Link from 'next/link';

import { Button } from '@/modules/core/ui/button';

export default async function NotFound() {
  const t = await getTranslations('Components.errors.notFound');

  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="flex h-full min-h-[70vh] flex-col items-center justify-center gap-6 bg-background p-8 text-center"
    >
      <div className="space-y-2">
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">{t('title')}</h1>
        <p className="text-muted-foreground">{t('description')}</p>
      </div>
      <Button
        variant="outline"
        asChild
      >
        <Link href="/dashboard">{t('goHome')}</Link>
      </Button>
    </main>
  );
}
