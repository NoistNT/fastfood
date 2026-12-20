'use client';

import type { DataTableColumnDef } from '@/modules/core/components/data-table-features';
import type { StaffRow } from '@/modules/staff/staff';

import { formatDate } from '@/lib/dates';
import { DataTableColumnHeader } from '@/modules/core/components/data-table-column-header';
import { Badge } from '@/modules/core/ui/badge';
import { StaffRowActions } from '@/modules/dashboard/components/staff-row-actions';
import { getStaffRoleLabel } from '@/modules/dashboard/components/staff-role';
import { UserRoleBadge } from '@/modules/dashboard/components/user-role-badge';

interface StaffColumnsOptions {
  tStaff: (key: string) => string;
  tTable: (key: string) => string;
  locale: string;
  currentUserId: string;
}

export function StaffRoleBadge({ role }: { role: string | null }) {
  if (!role) return <span className="text-sm text-muted-foreground">—</span>;
  return <UserRoleBadge role={role} />;
}

export function getStaffActiveLabel(tStaff: (key: string) => string, member: StaffRow) {
  return member.active ? tStaff('active') : tStaff('inactive');
}

export function formatStaffLastLogin(
  member: StaffRow,
  tStaff: (key: string) => string,
  locale: string
) {
  return member.lastLoginAt
    ? formatDate(new Date(member.lastLoginAt), { locale })
    : tStaff('never');
}

export const createColumns = ({
  tStaff,
  tTable,
  locale,
  currentUserId,
}: StaffColumnsOptions): DataTableColumnDef<StaffRow>[] => {
  const labels = {
    name: tStaff('columns.name'),
    email: tStaff('columns.email'),
    role: tStaff('columns.role'),
    active: tStaff('columns.active'),
    lastLogin: tStaff('columns.lastLogin'),
    actions: tTable('columns.actions'),
  };

  const formatRole = (member: StaffRow) =>
    member.role ? getStaffRoleLabel(tStaff, member.role) : '';
  const formatActive = (member: StaffRow) => getStaffActiveLabel(tStaff, member);
  const formatLastLogin = (member: StaffRow) => formatStaffLastLogin(member, tStaff, locale);

  return [
    {
      accessorKey: 'name',
      meta: {
        label: labels.name,
        exportValue: (member) => member.name,
      },
      header: ({ column }) => (
        <DataTableColumnHeader
          column={column}
          title={labels.name}
        />
      ),
      cell: ({ row }) => <span className="font-medium">{row.original.name}</span>,
    },
    {
      accessorKey: 'email',
      meta: {
        label: labels.email,
        exportValue: (member) => member.email,
      },
      header: ({ column }) => (
        <DataTableColumnHeader
          column={column}
          title={labels.email}
        />
      ),
      cell: ({ row }) => (
        <span className="text-sm text-muted-foreground">{row.original.email ?? '—'}</span>
      ),
    },
    {
      accessorKey: 'role',
      meta: {
        label: labels.role,
        exportValue: formatRole,
      },
      header: ({ column }) => (
        <DataTableColumnHeader
          column={column}
          title={labels.role}
        />
      ),
      cell: ({ row }) => <StaffRoleBadge role={row.original.role} />,
    },
    {
      accessorKey: 'active',
      meta: {
        label: labels.active,
        exportValue: formatActive,
      },
      header: ({ column }) => (
        <DataTableColumnHeader
          column={column}
          title={labels.active}
        />
      ),
      cell: ({ row }) => (
        <Badge variant={row.original.active ? 'success' : 'secondary'}>
          {formatActive(row.original)}
        </Badge>
      ),
    },
    {
      accessorKey: 'lastLoginAt',
      meta: {
        label: labels.lastLogin,
        exportValue: formatLastLogin,
      },
      header: ({ column }) => (
        <DataTableColumnHeader
          column={column}
          title={labels.lastLogin}
        />
      ),
      cell: ({ row }) => (
        <span className="text-sm text-muted-foreground">{formatLastLogin(row.original)}</span>
      ),
    },
    {
      id: 'actions',
      enableHiding: false,
      enableSorting: false,
      meta: { label: labels.actions },
      header: () => <span className="sr-only">{labels.actions}</span>,
      cell: ({ row }) => (
        <div className="flex justify-end">
          <StaffRowActions
            staff={row.original}
            currentUserId={currentUserId}
          />
        </div>
      ),
    },
  ];
};
