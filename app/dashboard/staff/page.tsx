import { getSession } from '@/lib/auth/session';
import { listStaff } from '@/modules/staff/staff';
import { StaffDirectory } from '@/modules/dashboard/components/staff-directory';

export default async function StaffPage() {
  const [staff, session] = await Promise.all([listStaff(), getSession()]);
  const currentUserId = session?.id ?? '';

  return (
    <StaffDirectory
      initialStaff={staff}
      currentUserId={currentUserId}
    />
  );
}
