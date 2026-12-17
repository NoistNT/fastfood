import type { USER_ROLES } from '@/types/auth';

import { notFound } from 'next/navigation';
import { getLocale, getTranslations } from 'next-intl/server';

import { formatDate, formatDateTime } from '@/lib/dates';
import { UserRoleBadge } from '@/modules/dashboard/components/user-role-badge';
import { getCustomerById } from '@/app/dashboard/customers/page';

interface Props {
  params: Promise<{ id: string }>;
}

export default async function CustomerDetailPage({ params }: Props) {
  const { id } = await params;
  const t = await getTranslations('CustomerDetail');
  const locale = await getLocale();

  const customer = await getCustomerById(id);

  if (!customer) notFound();

  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">{customer.name}</h1>
        <p className="text-sm text-muted-foreground">{t('description')}</p>
        <div className="flex flex-wrap gap-2 pt-2">
          {customer.roles.map((role) => (
            <UserRoleBadge
              key={role}
              role={role as USER_ROLES}
            />
          ))}
        </div>
      </header>

      <div className="grid gap-4 md:grid-cols-2">
        <section className="rounded-lg border bg-card p-6">
          <h2 className="mb-4 text-base font-semibold">{t('contact')}</h2>
          <dl className="space-y-3">
            <div>
              <dt className="text-sm font-medium text-muted-foreground">{t('email')}</dt>
              <dd className="text-sm font-medium">{customer.email}</dd>
            </div>
            <div>
              <dt className="text-sm font-medium text-muted-foreground">{t('phone')}</dt>
              <dd className="font-mono text-sm font-medium">
                {customer.phoneNumber ?? t('notProvided')}
              </dd>
            </div>
          </dl>
        </section>

        <section className="rounded-lg border bg-card p-6">
          <h2 className="mb-4 text-base font-semibold">{t('account')}</h2>
          <dl className="space-y-3">
            <div>
              <dt className="text-sm font-medium text-muted-foreground">{t('memberSince')}</dt>
              <dd className="font-mono text-sm font-medium">
                {formatDate(new Date(customer.createdAt), { locale })}
              </dd>
            </div>
            <div>
              <dt className="text-sm font-medium text-muted-foreground">{t('lastLogin')}</dt>
              <dd className="font-mono text-sm font-medium">
                {customer.lastLoginAt
                  ? formatDateTime(new Date(customer.lastLoginAt), { locale })
                  : t('never')}
              </dd>
            </div>
          </dl>
        </section>
      </div>
    </div>
  );
}
