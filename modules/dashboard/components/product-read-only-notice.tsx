'use client';

import { useTranslations } from 'next-intl';
import { Lock } from 'lucide-react';

import { cn } from '@/lib/utils';

export function ProductReadOnlyNotice({ className }: { className?: string }) {
  const t = useTranslations('Features.dashboard.products');

  return (
    <div
      className={cn(
        'flex items-center gap-2 border bg-card px-4 py-3 text-sm text-muted-foreground',
        className ?? 'rounded-xl'
      )}
    >
      <Lock
        className="size-4 shrink-0"
        aria-hidden="true"
      />
      <p role="status">{t('readOnlyNotice')}</p>
    </div>
  );
}
