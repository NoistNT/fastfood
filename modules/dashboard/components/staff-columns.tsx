'use client';

import type { DataTableColumnDef } from '@/modules/core/components/data-table-features';
import type { StaffRow } from '@/modules/staff/staff';

import { formatDate } from '@/lib/dates';
import { DataTableColumnHeader } from '@/modules/core/components/data-table-column-header';
import { Badge } from '@/modules/core/ui/badge';
import { StaffRowActions } from '@/modules/dashboard/components/staff-row-actions';
import { UserRoleBadge } from '@/modules/dashboard/components/user-role-badge';

interface StaffColumnsOptions {
  tStaff: (key: string) => string;
  tTable: (key: string) => string;
  locale: string;
  currentUserId: string;
}

function RoleCell({ role, fallback }: { role: string | null; fallback: string }) {
  if (!role) return <span className="text-sm text-muted-foreground">{fallback}</span>;
  return <UserRoleBadge role={role} />;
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

  return [
    {
      accessorKey: 'name',
      meta: { label: labels.name },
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
      meta: { label: labels.email },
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
      meta: { label: labels.role },
      header: ({ column }) => (
        <DataTableColumnHeader
          column={column}
          title={labels.role}
        />
      ),
      cell: ({ row }) => (
        <RoleCell
          role={row.original.role}
          fallback="—"
        />
      ),
    },
    {
      accessorKey: 'active',
      meta: { label: labels.active },
      header: ({ column }) => (
        <DataTableColumnHeader
          column={column}
          title={labels.active}
        />
      ),
      cell: ({ row }) => (
        <Badge variant={row.original.active ? 'success' : 'secondary'}>
          {row.original.active ? tStaff('active') : tStaff('inactive')}
        </Badge>
      ),
    },
    {
      accessorKey: 'lastLoginAt',
      meta: { label: labels.lastLogin },
      header: ({ column }) => (
        <DataTableColumnHeader
          column={column}
          title={labels.lastLogin}
        />
      ),
      cell: ({ row }) => (
        <span className="text-sm text-muted-foreground">
          {row.original.lastLoginAt
            ? formatDate(new Date(row.original.lastLoginAt), { locale })
            : tStaff('never')}
        </span>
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
