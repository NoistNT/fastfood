import { useTranslations } from 'next-intl';

import { USER_ROLES } from '@/types/auth';
import { Badge } from '@/modules/core/ui/badge';

interface UserRoleBadgeProps {
  role: string;
}

export function UserRoleBadge({ role }: UserRoleBadgeProps) {
  const t = useTranslations('Features.dashboard.customers.roleBadges');

  switch (role) {
    case USER_ROLES.ADMIN:
      return <Badge variant="default">{t('admin')}</Badge>;
    case USER_ROLES.STAFF:
      return <Badge variant="secondary">{t('staff')}</Badge>;
    case USER_ROLES.DELIVERY:
      return <Badge variant="secondary">{t('delivery')}</Badge>;
    default:
      return <Badge variant="secondary">{role}</Badge>;
  }
}
