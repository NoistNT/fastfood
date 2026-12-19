'use client';

import type { ColumnDef } from '@tanstack/react-table';
import type { DataTableFeatures } from '@/modules/core/components/data-table-features';
import type { CustomerRow } from '@/modules/customers/types';

import Link from 'next/link';

import { DataTableColumnHeader } from '@/modules/core/components/data-table-column-header';
import { CustomerActionsCell } from '@/modules/dashboard/components/customer-actions-cell';

export type { CustomerRow };

export const createColumns = (
  t: (key: string) => string,
  tTable: (key: string) => string,
  onEdit?: (customer: CustomerRow) => void,
  onMerge?: (customer: CustomerRow) => void
): ColumnDef<DataTableFeatures, CustomerRow>[] => {
  const labels = {
    name: t('customers.table.columns.name'),
    phoneNumber: t('customers.table.columns.phone'),
    address: t('customers.table.columns.address'),
    notes: t('customers.table.columns.notes'),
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
      cell: ({ row }) => {
        const name: string = row.getValue('name');
        const customerId = row.original.id;
        return (
          <Link
            href={`/dashboard/customers/${customerId}`}
            className="font-medium text-primary hover:text-primary/80 hover:underline"
          >
            {name}
          </Link>
        );
      },
    },
    {
      accessorKey: 'phoneNumber',
      meta: { label: labels.phoneNumber },
      header: ({ column }) => (
        <DataTableColumnHeader
          column={column}
          title={labels.phoneNumber}
        />
      ),
      cell: ({ row }) => {
        const phone: string | null = row.getValue('phoneNumber');
        return <span className="font-mono">{phone ?? '—'}</span>;
      },
    },
    {
      accessorKey: 'address',
      meta: { label: labels.address },
      header: ({ column }) => (
        <DataTableColumnHeader
          column={column}
          title={labels.address}
        />
      ),
      cell: ({ row }) => {
        const address: string | null = row.getValue('address');
        return <span className="text-sm text-muted-foreground">{address ?? '—'}</span>;
      },
    },
    {
      accessorKey: 'notes',
      meta: { label: labels.notes },
      header: ({ column }) => (
        <DataTableColumnHeader
          column={column}
          title={labels.notes}
        />
      ),
      cell: ({ row }) => {
        const notes: string | null = row.getValue('notes');
        return <span className="text-sm text-muted-foreground">{notes ?? '—'}</span>;
      },
    },
    {
      id: 'actions',
      enableHiding: false,
      meta: { label: labels.actions },
      header: () => <div className="text-right">{labels.actions}</div>,
      cell: ({ row }) => (
        <div className="flex justify-end">
          <CustomerActionsCell
            customer={row.original}
            onEdit={onEdit}
            onMerge={onMerge}
          />
        </div>
      ),
    },
  ];
};
