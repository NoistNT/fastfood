import { redirect } from 'next/navigation';

import { requireAdmin } from '@/lib/auth/guards';
import { OrderHistoryView } from '@/modules/dashboard/components/order-history-view';
import { findOrderHistory, parseOrderHistoryParams } from '@/modules/orders/history';

export default async function OrderHistoryPage() {
  const guard = await requireAdmin();
  if (!guard.ok) {
    redirect(guard.reason === 'unauthorized' ? '/login' : '/forbidden');
  }

  const initialResult = await findOrderHistory(parseOrderHistoryParams({}));
  return <OrderHistoryView initialResult={initialResult} />;
}
