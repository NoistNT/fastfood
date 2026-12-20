'use client';

import type { ReactNode } from 'react';
import type { DataTableColumnDef } from '@/modules/core/components/data-table-features';
import type { InventoryItem } from '@/modules/products/ingredients';
import type { StockStatus } from '@/lib/inventory-status';

import { formatDate } from '@/lib/dates';
import { Badge } from '@/modules/core/ui/badge';
import { DataTableColumnHeader } from '@/modules/core/components/data-table-column-header';

export type InventoryTableItem = InventoryItem & { status: StockStatus };

export function inventoryStatusVariant(status: StockStatus) {
  return status === 'out' ? 'destructive' : status === 'low' ? 'warning' : 'success';
}

export function inventoryStatusLabel(t: (key: string) => string, status: StockStatus) {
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

export function formatInventoryLastUpdated(item: InventoryTableItem, locale: string) {
  return formatDate(new Date(item.lastUpdated), { locale });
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

  const formatLastUpdated = (item: InventoryTableItem) => formatInventoryLastUpdated(item, locale);

  return [
    {
      accessorKey: 'ingredientName',
      meta: {
        label: labels.ingredient,
        exportValue: (item) => item.ingredientName,
      },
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
      meta: {
        label: labels.currentStock,
        exportValue: (item) => item.quantity,
      },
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
      meta: {
        label: labels.minThreshold,
        exportValue: (item) => item.minThreshold,
      },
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
      meta: {
        label: labels.unit,
        exportValue: (item) => item.unit,
      },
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
      meta: {
        label: labels.status,
        exportValue: (item) => inventoryStatusLabel(t, item.status),
      },
      header: labels.status,
      cell: ({ row }) => (
        <Badge variant={inventoryStatusVariant(row.original.status)}>
          {inventoryStatusLabel(t, row.original.status)}
        </Badge>
      ),
    },
    {
      accessorKey: 'lastUpdated',
      meta: {
        label: labels.lastUpdated,
        exportValue: formatLastUpdated,
      },
      header: ({ column }) => (
        <DataTableColumnHeader
          column={column}
          title={labels.lastUpdated}
        />
      ),
      cell: ({ row }) => (
        <span className="text-sm text-muted-foreground">{formatLastUpdated(row.original)}</span>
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
