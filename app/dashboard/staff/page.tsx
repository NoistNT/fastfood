import { getSession } from '@/lib/auth/session';
import { StaffDashboard } from '@/modules/dashboard/components/staff-dashboard';
import { listStaff } from '@/modules/staff/staff';

export default async function StaffPage() {
  const [staff, session] = await Promise.all([listStaff(), getSession()]);

  return (
    <StaffDashboard
      initialStaff={staff}
      currentUserId={session?.id ?? ''}
    />
  );
}
