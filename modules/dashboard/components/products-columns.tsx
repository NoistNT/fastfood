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
  tTable?: (key: string) => string
): ColumnDef<DataTableFeatures, ProductWithIngredients>[] => [
  {
    accessorKey: 'name',
    header: ({ column }) => (
      <DataTableColumnHeader
        column={column}
        title={tTable ? tTable('columns.name') : 'Name'}
      />
    ),
    cell: ({ row }) => {
      const name: string = row.getValue('name');
      return <span className="font-medium">{name}</span>;
    },
  },
  {
    accessorKey: 'description',
    header: ({ column }) => (
      <DataTableColumnHeader
        column={column}
        title={tTable ? tTable('columns.description') : 'Description'}
      />
    ),
    cell: ({ row }) => {
      const description: string = row.getValue('description');
      return <ProductDescription description={description} />;
    },
  },
  {
    accessorKey: 'price',
    header: ({ column }) => (
      <DataTableColumnHeader
        column={column}
        title={tTable ? tTable('columns.price') : 'Price'}
      />
    ),
    cell: ({ row }) => {
      const price: string = row.getValue('price');
      return <span className="font-mono font-medium">{formatMoney(price)}</span>;
    },
  },
  {
    accessorKey: 'ingredients',
    header: tTable ? tTable('columns.ingredients') : 'Ingredients',
    cell: ({ row }) => {
      const ingredients: string[] = row.getValue('ingredients');
      return <ProductIngredients ingredients={ingredients} />;
    },
  },
  {
    accessorKey: 'available',
    header: tTable ? tTable('columns.status') : 'Status',
    cell: ({ row }) => {
      const available: boolean = row.getValue('available');
      return <ProductAvailabilityBadge available={available} />;
    },
  },
  {
    id: 'actions',
    header: tTable ? tTable('columns.actions') : 'Actions',
    cell: ({ row }) => (
      <ProductActionsCell
        product={row.original}
        onEdit={onEdit}
      />
    ),
  },
];
