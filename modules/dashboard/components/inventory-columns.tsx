'use client';

import type { ReactNode } from 'react';
import type { DataTableColumnDef } from '@/modules/core/components/data-table-features';
import type { InventoryItem } from '@/modules/dashboard/inventory-queries';

import { formatDate } from '@/lib/dates';
import { Badge } from '@/modules/core/ui/badge';
import { DataTableColumnHeader } from '@/modules/core/components/data-table-column-header';

export type InventoryStatus = 'normal' | 'low' | 'out';

export type InventoryTableItem = InventoryItem & { status: InventoryStatus };

export function inventoryStatusVariant(status: InventoryStatus) {
  return status === 'out' ? 'destructive' : status === 'low' ? 'warning' : 'success';
}

export function inventoryStatusLabel(t: (key: string) => string, status: InventoryStatus) {
  return status === 'out'
    ? t('inventoryTable.status.outOfStock')
    : status === 'low'
      ? t('inventoryTable.status.lowStock')
      : t('inventoryTable.status.inStock');
}

interface InventoryColumnsOptions {
  t: (key: string) => string;
  tTable: (key: string) => string;
  locale: string;
  renderActions: (item: InventoryTableItem) => ReactNode;
}

export const createColumns = ({
  t,
  tTable,
  locale,
  renderActions,
}: InventoryColumnsOptions): DataTableColumnDef<InventoryTableItem>[] => {
  const labels = {
    ingredient: t('inventoryTable.columns.ingredient'),
    currentStock: t('inventoryTable.columns.currentStock'),
    minThreshold: t('inventoryTable.columns.minThreshold'),
    unit: t('inventoryTable.columns.unit'),
    status: t('inventoryTable.columns.status'),
    lastUpdated: t('inventoryTable.columns.lastUpdated'),
    actions: tTable('columns.actions'),
  };

  return [
    {
      accessorKey: 'ingredientName',
      meta: { label: labels.ingredient },
      header: ({ column }) => (
        <DataTableColumnHeader
          column={column}
          title={labels.ingredient}
        />
      ),
      cell: ({ row }) => <span className="font-medium">{row.original.ingredientName}</span>,
    },
    {
      accessorKey: 'quantity',
      meta: { label: labels.currentStock },
      header: ({ column }) => (
        <DataTableColumnHeader
          column={column}
          title={labels.currentStock}
          className="justify-end"
        />
      ),
      cell: ({ row }) => <div className="text-right font-mono">{row.original.quantity}</div>,
    },
    {
      accessorKey: 'minThreshold',
      meta: { label: labels.minThreshold },
      header: ({ column }) => (
        <DataTableColumnHeader
          column={column}
          title={labels.minThreshold}
          className="justify-end"
        />
      ),
      cell: ({ row }) => <div className="text-right font-mono">{row.original.minThreshold}</div>,
    },
    {
      accessorKey: 'unit',
      meta: { label: labels.unit },
      header: ({ column }) => (
        <DataTableColumnHeader
          column={column}
          title={labels.unit}
        />
      ),
      cell: ({ row }) => row.original.unit,
    },
    {
      accessorKey: 'status',
      enableSorting: false,
      meta: { label: labels.status },
      header: labels.status,
      cell: ({ row }) => (
        <Badge variant={inventoryStatusVariant(row.original.status)}>
          {inventoryStatusLabel(t, row.original.status)}
        </Badge>
      ),
    },
    {
      accessorKey: 'lastUpdated',
      meta: { label: labels.lastUpdated },
      header: ({ column }) => (
        <DataTableColumnHeader
          column={column}
          title={labels.lastUpdated}
        />
      ),
      cell: ({ row }) => (
        <span className="text-sm text-muted-foreground">
          {formatDate(new Date(row.original.lastUpdated), { locale })}
        </span>
      ),
    },
    {
      id: 'actions',
      enableHiding: false,
      enableSorting: false,
      meta: { label: labels.actions },
      header: () => <span className="sr-only">{labels.actions}</span>,
      cell: ({ row }) => <div className="flex justify-end">{renderActions(row.original)}</div>,
    },
  ];
};
