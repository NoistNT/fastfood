import { getLocale, getTranslations } from 'next-intl/server';

import { getSession } from '@/lib/auth/session';
import { formatDate } from '@/lib/dates';
import { Badge } from '@/modules/core/ui/badge';
import { Card, CardContent } from '@/modules/core/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/modules/core/ui/table';
import { listStaff } from '@/modules/staff/staff';
import { StaffAddButton } from '@/modules/dashboard/components/staff-add-button';
import { StaffRowActions } from '@/modules/dashboard/components/staff-row-actions';
import { UserRoleBadge } from '@/modules/dashboard/components/user-role-badge';

function RoleCell({ role }: { role: string | null }) {
  if (role === 'admin' || role === 'staff' || role === 'delivery') {
    return <UserRoleBadge role={role} />;
  }
  return <span className="text-sm text-muted-foreground">—</span>;
}

export default async function StaffPage() {
  const [staff, session, t] = await Promise.all([
    listStaff(),
    getSession(),
    getTranslations('Features.dashboard.staff'),
  ]);
  const locale = await getLocale();
  const currentUserId = session?.id ?? '';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{t('title')}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{t('description')}</p>
        </div>
        <StaffAddButton />
      </div>

      <Card>
        <CardContent className="p-0">
          <div className="hidden md:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t('columns.name')}</TableHead>
                  <TableHead>{t('columns.email')}</TableHead>
                  <TableHead>{t('columns.role')}</TableHead>
                  <TableHead>{t('columns.active')}</TableHead>
                  <TableHead>{t('columns.lastLogin')}</TableHead>
                  <TableHead className="w-12" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {staff.map((member) => (
                  <TableRow key={member.id}>
                    <TableCell className="font-medium">{member.name}</TableCell>
                    <TableCell>{member.email ?? '—'}</TableCell>
                    <TableCell>
                      <RoleCell role={member.role} />
                    </TableCell>
                    <TableCell>
                      <Badge variant={member.active ? 'success' : 'secondary'}>
                        {member.active ? t('active') : t('inactive')}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {member.lastLoginAt
                        ? formatDate(new Date(member.lastLoginAt), { locale })
                        : t('never')}
                    </TableCell>
                    <TableCell className="text-right">
                      <StaffRowActions
                        staff={member}
                        currentUserId={currentUserId}
                      />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          <ul className="divide-y md:hidden">
            {staff.map((member) => (
              <li
                key={member.id}
                className="p-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-medium">{member.name}</p>
                    <p className="truncate text-xs text-muted-foreground">{member.email}</p>
                  </div>
                  <StaffRowActions
                    staff={member}
                    currentUserId={currentUserId}
                  />
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <RoleCell role={member.role} />
                  <Badge variant={member.active ? 'success' : 'secondary'}>
                    {member.active ? t('active') : t('inactive')}
                  </Badge>
                </div>
                <p className="mt-2 text-xs text-muted-foreground">
                  {t('columns.lastLogin')}:{' '}
                  {member.lastLoginAt
                    ? formatDate(new Date(member.lastLoginAt), { locale })
                    : t('never')}
                </p>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}
