'use client';

import type { ColumnDef } from '@tanstack/react-table';
import type { ProductWithIngredients } from '@/modules/products/types';
import type { DataTableFeatures } from '@/modules/core/components/data-table-features';

import { DataTableColumnHeader } from '@/modules/core/components/data-table-column-header';
import { formatMoney } from '@/lib/money';
import { ProductActionsCell } from '@/modules/dashboard/components/product-actions-cell';
import { ProductAvailabilityBadge } from '@/modules/dashboard/components/product-availability-badge';
import { ProductDescription } from '@/modules/dashboard/components/product-description';
import { ProductIngredients } from '@/modules/dashboard/components/product-ingredients';

export const createColumns = (
  onEdit: (product: ProductWithIngredients) => void,
  tTable: (key: string) => string
): ColumnDef<DataTableFeatures, ProductWithIngredients>[] => {
  const labels = {
    name: tTable('columns.name'),
    description: tTable('columns.description'),
    price: tTable('columns.price'),
    ingredients: tTable('columns.ingredients'),
    status: tTable('columns.status'),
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
        return <span className="font-medium">{name}</span>;
      },
    },
    {
      accessorKey: 'description',
      meta: { label: labels.description },
      header: ({ column }) => (
        <DataTableColumnHeader
          column={column}
          title={labels.description}
        />
      ),
      cell: ({ row }) => {
        const description: string = row.getValue('description');
        return <ProductDescription description={description} />;
      },
    },
    {
      accessorKey: 'price',
      meta: { label: labels.price },
      header: ({ column }) => (
        <DataTableColumnHeader
          column={column}
          title={labels.price}
        />
      ),
      cell: ({ row }) => {
        const price: string = row.getValue('price');
        return <span className="font-mono font-medium">{formatMoney(price)}</span>;
      },
    },
    {
      accessorKey: 'ingredients',
      meta: { label: labels.ingredients },
      header: labels.ingredients,
      cell: ({ row }) => {
        const ingredients: string[] = row.getValue('ingredients');
        return <ProductIngredients ingredients={ingredients} />;
      },
    },
    {
      accessorKey: 'available',
      meta: { label: labels.status },
      header: labels.status,
      cell: ({ row }) => {
        const available: boolean = row.getValue('available');
        return <ProductAvailabilityBadge available={available} />;
      },
    },
    {
      id: 'actions',
      meta: { label: labels.actions },
      header: labels.actions,
      cell: ({ row }) => (
        <ProductActionsCell
          product={row.original}
          onEdit={onEdit}
        />
      ),
    },
  ];
};
