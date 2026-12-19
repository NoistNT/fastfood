import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { ArrowLeft } from 'lucide-react';

import { hasOperationalRole, isDeliveryOnlyRole } from '@/lib/auth/roles';
import { getSession } from '@/lib/auth/session';
import { SignOutButton } from '@/modules/auth/components/sign-out-button';
import { Button } from '@/modules/core/ui/button';

function ForbiddenIllustration() {
  return (
    <svg
      viewBox="0 0 240 160"
      aria-hidden="true"
      className="mx-auto h-36 w-56"
    >
      <rect
        x="20"
        y="24"
        width="200"
        height="112"
        rx="20"
        className="fill-muted/50 stroke-border"
        strokeWidth="2"
      />
      <rect
        x="44"
        y="46"
        width="88"
        height="68"
        rx="12"
        className="fill-card stroke-border"
        strokeWidth="2"
      />
      <path
        d="M60 66h56M60 78h38M60 90h48"
        className="stroke-muted-foreground/40"
        strokeWidth="4"
        strokeLinecap="round"
      />
      <circle
        cx="172"
        cy="76"
        r="36"
        className="fill-destructive/10"
      />
      <rect
        x="152"
        y="72"
        width="40"
        height="30"
        rx="8"
        className="fill-card stroke-destructive"
        strokeWidth="3"
      />
      <path
        d="M160 72v-8a12 12 0 0 1 24 0v8"
        className="fill-none stroke-destructive"
        strokeWidth="4"
        strokeLinecap="round"
      />
      <circle
        cx="172"
        cy="86"
        r="3.5"
        className="fill-destructive"
      />
      <path
        d="M172 89v5"
        className="stroke-destructive"
        strokeWidth="3"
        strokeLinecap="round"
      />
    </svg>
  );
}

export default async function Forbidden() {
  const t = await getTranslations('Components.errors.forbidden');
  const session = await getSession();
  const canReturn = session ? hasOperationalRole(session.roles) : false;
  const canReturnToDeliveries = session ? isDeliveryOnlyRole(session.roles) : false;
  const hasReturn = canReturn || canReturnToDeliveries;

  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="flex min-h-[80vh] items-center justify-center bg-background p-6"
    >
      <div className="w-full max-w-lg space-y-6 rounded-2xl border bg-card p-8 text-center">
        <ForbiddenIllustration />

        <div className="space-y-2">
          <h1 className="text-2xl font-semibold tracking-tight">{t('title')}</h1>
          <p className="text-muted-foreground">
            {canReturn
              ? t('description')
              : canReturnToDeliveries
                ? t('descriptionDelivery')
                : t('descriptionNoRole')}
          </p>
        </div>

        <div className="flex flex-col justify-center gap-3 sm:flex-row">
          {canReturn && (
            <Button asChild>
              <Link href="/dashboard/orders">
                <ArrowLeft aria-hidden="true" />
                {t('backToOrders')}
              </Link>
            </Button>
          )}
          {canReturnToDeliveries && (
            <Button asChild>
              <Link href="/dashboard">
                <ArrowLeft aria-hidden="true" />
                {t('backToDeliveries')}
              </Link>
            </Button>
          )}
          <SignOutButton variant={hasReturn ? 'outline' : 'default'} />
        </div>
      </div>
    </main>
  );
}
