import { useTranslations } from 'next-intl';

import { Badge } from '@/modules/core/ui/badge';

export function getProductAvailabilityLabel(t: (key: string) => string, available: boolean) {
  return t(available ? 'status.products.available' : 'status.products.unavailable');
}

interface ProductAvailabilityBadgeProps {
  available: boolean;
}

export function ProductAvailabilityBadge({ available }: ProductAvailabilityBadgeProps) {
  const t = useTranslations('Common');

  return (
    <Badge variant={available ? 'success' : 'destructive'}>
      {getProductAvailabilityLabel(t, available)}
    </Badge>
  );
}
