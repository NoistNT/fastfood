import { redirect } from 'next/navigation';

import { hasDeliveryRole, hasOperationalRole } from '@/lib/auth/roles';
import { getSession } from '@/lib/auth/session';
import DashboardSidebar from '@/modules/dashboard/components/sidebar';
import DashboardHeader from '@/modules/dashboard/components/header';
import { DeliveryHeader } from '@/modules/dashboard/components/delivery-header';
import { ErrorBoundary } from '@/modules/core/components/error-boundary';

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const user = await getSession();

  if (!user) {
    redirect('/login');
  }

  const isOperational = hasOperationalRole(user.roles);
  const isDeliveryOnly = hasDeliveryRole(user.roles) && !isOperational;
  if (!isOperational && !isDeliveryOnly) {
    redirect('/forbidden');
  }

  if (isDeliveryOnly) {
    return (
      <div className="min-h-screen bg-background p-3 md:p-4">
        <div className="mx-auto flex min-h-[calc(100vh-1.5rem)] max-w-3xl flex-col overflow-hidden rounded-2xl border bg-card shadow-[0_1px_2px_rgba(0,0,0,0.04)] md:min-h-[calc(100vh-2rem)]">
          <DeliveryHeader user={{ id: user.id, name: user.name, email: user.email }} />
          <section className="flex-1 overflow-y-auto bg-muted/30 p-4 sm:p-6">
            <ErrorBoundary>{children}</ErrorBoundary>
          </section>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background p-3 md:p-4">
      <div className="mx-auto flex min-h-[calc(100vh-1.5rem)] max-w-[1600px] overflow-hidden rounded-2xl border bg-card shadow-[0_1px_2px_rgba(0,0,0,0.04)] md:min-h-[calc(100vh-2rem)]">
        <DashboardSidebar />
        <div className="flex min-w-0 flex-1 flex-col">
          <DashboardHeader />
          <section className="flex-1 overflow-y-auto bg-muted/30 p-4 sm:p-6">
            <div className="mx-auto w-full max-w-6xl">
              <ErrorBoundary>{children}</ErrorBoundary>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
