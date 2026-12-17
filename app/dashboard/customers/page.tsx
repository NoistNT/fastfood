import { listCustomers } from '@/modules/customers/queries';
import { CustomersDashboard } from '@/modules/dashboard/components/customers-dashboard';

interface Props {
  searchParams: Promise<{ search?: string }>;
}

export default async function CustomersPage({ searchParams }: Props) {
  const { search } = await searchParams;
  const customers = await listCustomers(search);

  return (
    <CustomersDashboard
      initialCustomers={customers}
      initialSearch={search}
    />
  );
}
