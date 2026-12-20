'use client';

import type { DataTableColumnDef } from '@/modules/core/components/data-table-features';
import type { ProductCatalogItem } from '@/modules/products/types';

import { DataTableColumnHeader } from '@/modules/core/components/data-table-column-header';
import { formatMoney } from '@/lib/money';
import { ProductActionsCell } from '@/modules/dashboard/components/product-actions-cell';
import {
  ProductAvailabilityBadge,
  getProductAvailabilityLabel,
} from '@/modules/dashboard/components/product-availability-badge';
import { ProductDescription } from '@/modules/dashboard/components/product-description';
import { ProductIngredients } from '@/modules/dashboard/components/product-ingredients';

interface ProductColumnsOptions {
  tTable: (key: string) => string;
  tCommon: (key: string) => string;
  locale: string;
  canManage: boolean;
  onEdit: (product: ProductCatalogItem) => void;
  onArchived?: (productId: number) => void;
}

export function formatProductPrice(product: ProductCatalogItem, locale: string) {
  return formatMoney(product.price, { locale });
}

export const createColumns = ({
  tTable,
  tCommon,
  locale,
  canManage,
  onEdit,
  onArchived,
}: ProductColumnsOptions): DataTableColumnDef<ProductCatalogItem>[] => {
  const labels = {
    name: tTable('columns.name'),
    description: tTable('columns.description'),
    price: tTable('columns.price'),
    ingredients: tTable('columns.ingredients'),
    status: tTable('columns.status'),
    actions: tTable('columns.actions'),
  };

  const formatPrice = (product: ProductCatalogItem) => formatProductPrice(product, locale);

  const columns: DataTableColumnDef<ProductCatalogItem>[] = [
    {
      accessorKey: 'name',
      meta: {
        label: labels.name,
        exportValue: (product) => product.name,
      },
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
      meta: {
        label: labels.description,
        exportValue: (product) => product.description,
      },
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
      meta: {
        label: labels.price,
        exportValue: formatPrice,
      },
      header: ({ column }) => (
        <DataTableColumnHeader
          column={column}
          title={labels.price}
          className="justify-end"
        />
      ),
      cell: ({ row }) => (
        <div className="text-right font-mono font-medium">{formatPrice(row.original)}</div>
      ),
    },
    {
      accessorKey: 'ingredients',
      enableSorting: false,
      meta: {
        label: labels.ingredients,
        exportValue: (product) => product.ingredients.join(', '),
      },
      header: labels.ingredients,
      cell: ({ row }) => {
        const ingredients: string[] = row.getValue('ingredients');
        return <ProductIngredients ingredients={ingredients} />;
      },
    },
    {
      accessorKey: 'available',
      enableSorting: false,
      meta: {
        label: labels.status,
        exportValue: (product) => getProductAvailabilityLabel(tCommon, product.available),
      },
      header: labels.status,
      cell: ({ row }) => {
        const available: boolean = row.getValue('available');
        return <ProductAvailabilityBadge available={available} />;
      },
    },
  ];

  if (canManage) {
    columns.push({
      id: 'actions',
      enableHiding: false,
      enableSorting: false,
      meta: { label: labels.actions },
      header: () => <span className="sr-only">{labels.actions}</span>,
      cell: ({ row }) => (
        <div className="flex justify-end">
          <ProductActionsCell
            product={row.original}
            onEdit={onEdit}
            onArchived={onArchived}
          />
        </div>
      ),
    });
  }

  return columns;
};
