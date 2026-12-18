import { listCustomers } from '@/modules/customers/queries';
import { CustomersDashboard } from '@/modules/dashboard/components/customers-dashboard';

export default async function CustomersPage() {
  const customers = await listCustomers();

  return <CustomersDashboard initialCustomers={customers} />;
}
