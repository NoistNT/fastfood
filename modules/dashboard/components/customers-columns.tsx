'use client';

import type { DataTableColumnDef } from '@/modules/core/components/data-table-features';
import type { CustomerRow } from '@/modules/customers/types';

import Link from 'next/link';

import { DataTableColumnHeader } from '@/modules/core/components/data-table-column-header';
import { getUsualAddress } from '@/modules/customers/addresses';
import { formatCustomerName } from '@/modules/customers/name';
import { CustomerActionsCell } from '@/modules/dashboard/components/customer-actions-cell';

export type { CustomerRow };

function usualAddressDirections(customer: CustomerRow): string | null {
  const directions = getUsualAddress(customer.addresses)?.directions ?? '';
  return directions.length > 0 ? directions : null;
}

export const createColumns = (
  t: (key: string) => string,
  tTable: (key: string) => string,
  onEdit?: (customer: CustomerRow) => void,
  onMerge?: (customer: CustomerRow) => void
): DataTableColumnDef<CustomerRow>[] => {
  const labels = {
    name: t('customers.table.columns.name'),
    phoneNumber: t('customers.table.columns.phone'),
    usualAddress: t('customers.table.columns.usualAddress'),
    directions: t('customers.table.columns.directions'),
    actions: tTable('columns.actions'),
  };

  return [
    {
      accessorKey: 'name',
      meta: {
        label: labels.name,
        exportValue: (customer) => formatCustomerName(customer.name),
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
            {formatCustomerName(name)}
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
      id: 'usualAddress',
      accessorFn: (customer) => getUsualAddress(customer.addresses)?.address ?? '',
      meta: {
        label: labels.usualAddress,
        exportValue: (customer) => getUsualAddress(customer.addresses)?.address ?? null,
      },
      header: ({ column }) => (
        <DataTableColumnHeader
          column={column}
          title={labels.usualAddress}
        />
      ),
      cell: ({ row }) => {
        const usual = getUsualAddress(row.original.addresses);
        return <span className="text-sm text-muted-foreground">{usual?.address ?? '—'}</span>;
      },
    },
    {
      id: 'directions',
      accessorFn: (customer) => getUsualAddress(customer.addresses)?.directions ?? '',
      meta: {
        label: labels.directions,
        exportValue: (customer) => usualAddressDirections(customer),
      },
      header: ({ column }) => (
        <DataTableColumnHeader
          column={column}
          title={labels.directions}
        />
      ),
      cell: ({ row }) => {
        const directions = usualAddressDirections(row.original);
        return <span className="text-sm text-muted-foreground">{directions ?? '—'}</span>;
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
