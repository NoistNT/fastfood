'use client';

import type { DataTableColumnDef } from '@/modules/core/components/data-table-features';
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
): DataTableColumnDef<CustomerRow>[] => {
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
      meta: {
        label: labels.name,
        exportValue: (customer) => customer.name,
      },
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
            className="font-medium text-foreground underline-offset-4 hover:underline"
          >
            {name}
          </Link>
        );
      },
    },
    {
      accessorKey: 'phoneNumber',
      meta: {
        label: labels.phoneNumber,
        exportValue: (customer) => customer.phoneNumber,
      },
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
      meta: {
        label: labels.address,
        exportValue: (customer) => customer.address,
      },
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
      meta: {
        label: labels.notes,
        exportValue: (customer) => customer.notes,
      },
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
      enableSorting: false,
      meta: { label: labels.actions },
      header: () => <span className="sr-only">{labels.actions}</span>,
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
