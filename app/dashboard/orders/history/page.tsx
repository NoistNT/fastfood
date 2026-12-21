import { redirect } from 'next/navigation';

import { requireAdmin } from '@/lib/auth/guards';
import { getNow } from '@/lib/clock';
import { OrderHistoryView } from '@/modules/dashboard/components/order-history-view';
import { findOrderHistory, parseOrderHistoryParams } from '@/modules/orders/history';

interface Props {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function OrderHistoryPage({ searchParams }: Props) {
  const guard = await requireAdmin();
  if (!guard.ok) {
    redirect(guard.reason === 'unauthorized' ? '/login' : '/forbidden');
  }

  const params = await searchParams;
  // Free-text history search is POST-only; never filter PII from URL query strings.
  const initialFilters = parseOrderHistoryParams({ ...params, q: undefined });
  const initialResult = await findOrderHistory(initialFilters);
  return (
    <OrderHistoryView
      initialResult={initialResult}
      initialFilters={initialFilters}
      now={getNow().toISOString()}
    />
  );
}
