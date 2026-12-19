'use client';

import { useTranslations } from 'next-intl';
import { AlertTriangle, RefreshCw } from 'lucide-react';

import { Button } from '@/modules/core/ui/button';

export default function NewOrderError({ retry }: { error: unknown; retry: () => void }) {
  const t = useTranslations('Features.dashboard.intake');

  return (
    <div
      role="alert"
      className="flex min-h-64 flex-col items-center justify-center gap-4 rounded-xl border bg-card p-6 text-center"
    >
      <AlertTriangle
        className="size-8 text-destructive"
        aria-hidden="true"
      />
      <p className="max-w-md text-sm text-muted-foreground">{t('productsLoadFailed')}</p>
      <Button
        type="button"
        variant="outline"
        onClick={() => retry()}
      >
        <RefreshCw
          className="size-4"
          aria-hidden="true"
        />
        {t('retry')}
      </Button>
    </div>
  );
}
