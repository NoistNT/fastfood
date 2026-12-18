import OrdersDashboard from '@/modules/dashboard/components/orders-dashboard';
import { findAll } from '@/modules/orders/actions/actions';
import { listDeliveryDrivers } from '@/modules/orders/queries';
import { hasAdminRole } from '@/lib/auth/roles';
import { getSession } from '@/lib/auth/session';
import { resolveOrdersDay } from '@/modules/orders/day';

interface Props {
  searchParams: Promise<{ date?: string }>;
}

export default async function Page({ searchParams }: Props) {
  const { date } = await searchParams;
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
    />
  );
}
