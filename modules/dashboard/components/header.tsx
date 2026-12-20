'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { useAuth } from '@/modules/auth/context/auth-context';
import { Button } from '@/modules/core/ui/button';
import { UserMenu } from '@/modules/core/components/user-menu';

const BACK_TARGETS = [
  { pattern: /^\/dashboard\/orders\/new$/, href: '/dashboard/orders', labelKey: 'orders' },
  {
    pattern: /^\/dashboard\/orders\/history$/,
    href: '/dashboard/orders',
    labelKey: 'orders',
  },
  {
    pattern: /^\/dashboard\/customers\/[^/]+$/,
    href: '/dashboard/customers',
    labelKey: 'customers',
  },
] as const;

export default function DashboardHeader() {
  const pathname = usePathname();
  const { user } = useAuth();
  const t = useTranslations('Components.sidebar');
  const tHeader = useTranslations('Components.header');

  const sectionKey = ['customers', 'staff', 'products', 'inventory', 'orders', 'reports'].find(
    (key) => pathname === `/dashboard/${key}` || pathname.startsWith(`/dashboard/${key}/`)
  );
  const childKey =
    pathname === '/dashboard/orders/new'
      ? 'newOrder'
      : pathname === '/dashboard/orders/history'
        ? 'orderHistory'
        : /^\/dashboard\/customers\/[^/]+$/.test(pathname)
          ? 'customer'
          : null;
  const backTarget = BACK_TARGETS.find(({ pattern }) => pattern.test(pathname)) ?? null;
  const sectionIsBackTarget =
    backTarget !== null &&
    sectionKey !== undefined &&
    backTarget.href === `/dashboard/${sectionKey}`;
  const showSectionCrumb = sectionKey !== undefined && !sectionIsBackTarget;
  const currentLabel = childKey ? tHeader(childKey) : sectionKey ? t(sectionKey) : t('dashboard');

  return (
    <header className="shrink-0 border-b bg-card pl-16 pr-4 md:pl-6 md:pr-6">
      <div className="flex h-14 items-center justify-between gap-4">
        <nav
          className="flex min-w-0 items-center gap-2 text-sm"
          aria-label={tHeader('breadcrumb')}
        >
          {backTarget && (
            <Button
              asChild
              variant="ghost"
              size="sm"
            >
              <Link
                href={backTarget.href}
                aria-label={tHeader('backTo', { section: t(backTarget.labelKey) })}
              >
                <ArrowLeft aria-hidden="true" />
                {t(backTarget.labelKey)}
              </Link>
            </Button>
          )}
          <span
            className="truncate font-medium text-foreground md:hidden"
            aria-current="page"
          >
            {currentLabel}
          </span>
          <div className="hidden min-w-0 items-center gap-2 md:flex">
            <Link
              href="/dashboard"
              aria-current={!sectionKey ? 'page' : undefined}
              className="text-muted-foreground transition-colors hover:text-foreground"
            >
              {t('dashboard')}
            </Link>
            {showSectionCrumb && (
              <>
                <span
                  aria-hidden="true"
                  className="text-muted-foreground/60"
                >
                  /
                </span>
                <span
                  className="truncate text-muted-foreground"
                  aria-current={!childKey ? 'page' : undefined}
                >
                  {t(sectionKey)}
                </span>
              </>
            )}
            {childKey && (
              <>
                <span
                  aria-hidden="true"
                  className="text-muted-foreground/60"
                >
                  /
                </span>
                <span
                  className="truncate font-medium text-foreground"
                  aria-current="page"
                >
                  {tHeader(childKey)}
                </span>
              </>
            )}
          </div>
        </nav>

        {user && (
          <div className="md:hidden">
            <UserMenu
              user={{
                id: user.id,
                name: user.name,
                email: user.email,
              }}
            />
          </div>
        )}
      </div>
    </header>
  );
}
