import { getTranslations } from 'next-intl/server';

import { requireOperationalRole } from '@/lib/auth/guards';

/** Operational (staff/admin) order access; throws the localized unauthorized error. */
export async function assertOperationalOrderAccess() {
  const guard = await requireOperationalRole();
  if (!guard.ok) {
    const t = await getTranslations('Features.orders.errors');
    throw new Error(t('unauthorized'));
  }
  return guard.user;
}
