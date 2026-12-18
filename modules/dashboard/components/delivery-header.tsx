'use client';

import { UtensilsCrossed } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { UserMenu } from '@/modules/core/components/user-menu';

interface DeliveryHeaderProps {
  user: {
    id: string;
    name: string | null;
    email: string | null;
  };
}

export function DeliveryHeader({ user }: DeliveryHeaderProps) {
  const t = useTranslations('Features.dashboard.delivery');
  const tNav = useTranslations('Components.sidebar');

  return (
    <header className="flex h-14 items-center justify-between gap-4 border-b bg-card px-4 md:px-6">
      <div className="flex items-center gap-3">
        <span className="flex size-9 items-center justify-center rounded-xl bg-primary text-primary-foreground">
          <UtensilsCrossed
            className="size-4"
            aria-hidden="true"
          />
        </span>
        <div className="flex flex-col leading-tight">
          <span className="text-sm font-semibold tracking-tight">{tNav('brand')}</span>
          <span className="text-[11px] text-muted-foreground">{t('title')}</span>
        </div>
      </div>
      <UserMenu user={user} />
    </header>
  );
}
