import OrdersDashboard from '@/modules/dashboard/components/orders-dashboard';
import { findAll } from '@/modules/orders/actions/actions';
import { listDeliveryDrivers } from '@/modules/orders/queries';
import { hasAdminRole } from '@/lib/auth/roles';
import { getSession } from '@/lib/auth/session';
import { getNow } from '@/lib/clock';
import { resolveOrdersDay } from '@/modules/orders/day';

interface Props {
  searchParams: Promise<{
    date?: string;
    status?: string;
    source?: string;
    attention?: string;
    order?: string;
  }>;
}

export default async function Page({ searchParams }: Props) {
  const { date, status, source, attention, order } = await searchParams;
  const { selectedDay, todayKey, window } = resolveOrdersDay(date);

  const [orders, drivers, session] = await Promise.all([
    findAll(window.start, 100),
    listDeliveryDrivers(),
    getSession(),
  ]);

  return (
    <OrdersDashboard
      orders={orders}
      drivers={drivers}
      isAdmin={hasAdminRole(session?.roles)}
      selectedDay={selectedDay}
      todayKey={todayKey}
      initialStatus={status}
      initialSource={source}
      initialAttention={attention}
      initialOrderId={typeof order === 'string' && order.length > 0 ? order : undefined}
      now={getNow().toISOString()}
    />
  );
}
