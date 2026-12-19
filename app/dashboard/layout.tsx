import { redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';

import { hasOperationalRole, isDeliveryOnlyRole } from '@/lib/auth/roles';
import { getSession } from '@/lib/auth/session';
import DashboardSidebar from '@/modules/dashboard/components/sidebar';
import DashboardHeader from '@/modules/dashboard/components/header';
import { DeliveryHeader } from '@/modules/dashboard/components/delivery-header';
import { ErrorBoundary } from '@/modules/core/components/error-boundary';
import { KeyboardShortcuts } from '@/modules/core/components/keyboard-shortcuts';

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const user = await getSession();

  if (!user) {
    redirect('/login');
  }

  const isOperational = hasOperationalRole(user.roles);
  const isDeliveryOnly = isDeliveryOnlyRole(user.roles);
  if (!isOperational && !isDeliveryOnly) {
    redirect('/forbidden');
  }

  const tNav = await getTranslations('Components.sidebar');

  if (isDeliveryOnly) {
    return (
      <div className="h-full bg-background p-3 md:p-4">
        <div className="relative mx-auto flex h-full max-w-3xl flex-col overflow-hidden rounded-2xl border bg-card shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
          <DeliveryHeader user={{ id: user.id, name: user.name, email: user.email }} />
          <DeliveryHeader user={{ id: user.id, name: user.name, email: user.email }} />
          <main
            id="main-content"
            tabIndex={-1}
            aria-label={tNav('mainLandmark')}
            className="min-h-0 flex-1 overflow-y-auto bg-muted/30 p-4 sm:p-6"
            data-dashboard-scroll
          >
            <ErrorBoundary>{children}</ErrorBoundary>
          </main>
        </div>
      </div>
    );
  }

  return (
    <div className="h-full bg-background p-3 md:p-4">
      {/* Shortcuts target operational dashboard navigation/search only. */}
      <KeyboardShortcuts />
      <div className="relative mx-auto flex h-full max-w-[1600px] overflow-hidden rounded-2xl border bg-card shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
        <DashboardSidebar />
        <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
          <DashboardHeader />
          <main
            id="main-content"
            tabIndex={-1}
            aria-label={tNav('mainLandmark')}
            className="min-h-0 flex-1 overflow-y-auto bg-muted/30 p-4 sm:p-6"
            data-dashboard-scroll
          >
            <div className="mx-auto w-full max-w-6xl">
              <ErrorBoundary>{children}</ErrorBoundary>
            </div>
          </main>
        </div>
      </div>
    </div>
  );
}
