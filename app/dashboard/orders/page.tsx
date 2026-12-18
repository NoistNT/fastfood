import OrdersDashboard from '@/modules/dashboard/components/orders-dashboard';
import { findAll } from '@/modules/orders/actions/actions';
import { listDeliveryDrivers } from '@/modules/orders/queries';
import { hasAdminRole } from '@/lib/auth/roles';
import { getSession } from '@/lib/auth/session';
import { businessDayFromKey } from '@/lib/dates';

interface Props {
  searchParams: Promise<{ date?: string }>;
}

export default async function Page({ searchParams }: Props) {
  const { date } = await searchParams;
  // Optional day filter (?date=YYYY-MM-DD); without it the board shows the
  // latest orders across days.
  const dayWindow = date ? businessDayFromKey(date) : null;
  const [orders, drivers, session] = await Promise.all([
    findAll(dayWindow?.start, 100),
    listDeliveryDrivers(),
    getSession(),
  ]);

  return (
    <OrdersDashboard
      orders={orders}
      drivers={drivers}
      isAdmin={hasAdminRole(session?.roles)}
    />
  );
}
