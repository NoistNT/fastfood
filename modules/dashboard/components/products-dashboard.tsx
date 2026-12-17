'use client';

import type { ProductWithIngredients } from '@/modules/products/types';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Plus } from 'lucide-react';

import { Button } from '@/modules/core/ui/button';
import { DataTable } from '@/modules/core/components/data-table';
import { ProductActionsCell } from '@/modules/dashboard/components/product-actions-cell';
import { ProductAvailabilityBadge } from '@/modules/dashboard/components/product-availability-badge';
import { ProductDescription } from '@/modules/dashboard/components/product-description';
import { ProductFormDialog } from '@/modules/dashboard/components/product-form-dialog';
import { ProductIngredients } from '@/modules/dashboard/components/product-ingredients';
import { createColumns } from '@/modules/dashboard/components/products-columns';
import { useIngredients } from '@/modules/core/hooks/use-api-cache';
import { exportToCSV } from '@/lib/utils';
import { formatMoney } from '@/lib/money';
import { TableSkeleton } from '@/modules/core/ui/skeleton-components';

export type { ProductWithIngredients };

interface ProductsDashboardProps {
  initialProducts: ProductWithIngredients[];
}

export function ProductsDashboard({ initialProducts }: ProductsDashboardProps) {
  const t = useTranslations('Features.dashboard.products');
  const tTable = useTranslations('Common.table');
  const [products, setProducts] = useState<ProductWithIngredients[]>(initialProducts);
  const [loading, setLoading] = useState(false);
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<ProductWithIngredients | undefined>();

  const { data: ingredientsData } = useIngredients();
  const ingredientOptions = (ingredientsData?.data ?? []) as {
    id: number;
    name: string;
    unit: string;
  }[];

  const fetchProducts = async () => {
    try {
      setLoading(true);
      const response = await fetch('/api/products');
      if (response.ok) {
        const data = await response.json();
        setProducts(data.data ?? []);
      }
    } catch (_error) {
      // TODO: Add proper error handling
    } finally {
      setLoading(false);
    }
  };

  const handleCreateSuccess = () => {
    fetchProducts();
  };

  const handleEditSuccess = () => {
    fetchProducts();
    setEditingProduct(undefined);
  };

  const handleExportProductsCSV = () => {
    exportToCSV(products, 'products.csv');
  };

  if (loading && products.length === 0) {
    return (
      <div className="flex justify-center p-8">
        <TableSkeleton
          rows={3}
          columns={4}
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">{t('title')}</h1>
        <Button onClick={() => setIsCreateDialogOpen(true)}>
          <Plus
            className="mr-1.5 h-4 w-4"
            aria-hidden="true"
          />
          {t('addProduct')}
        </Button>
      </div>

      <div className="hidden overflow-hidden rounded-lg border border-border bg-card px-2 py-0 md:block">
        <DataTable
          columns={createColumns(setEditingProduct, tTable)}
          data={products}
          onExportCSV={handleExportProductsCSV}
        />
      </div>

      <ul className="space-y-3 md:hidden">
        {products.map((product) => (
          <li
            key={product.id}
            className="rounded-xl border bg-card p-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0 space-y-1">
                <h2 className="font-medium">{product.name}</h2>
                <ProductDescription
                  description={product.description}
                  multiline
                />
              </div>
              <ProductAvailabilityBadge available={product.available} />
            </div>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-sm font-semibold">{formatMoney(product.price)}</span>
              <ProductIngredients ingredients={product.ingredients} />
            </div>
            <div className="mt-3 border-t pt-3">
              <ProductActionsCell
                product={product}
                onEdit={setEditingProduct}
              />
            </div>
          </li>
        ))}
      </ul>

      <ProductFormDialog
        key={`create-${isCreateDialogOpen}`}
        open={isCreateDialogOpen}
        onOpenChange={setIsCreateDialogOpen}
        ingredients={ingredientOptions}
        onSuccess={handleCreateSuccess}
      />

      <ProductFormDialog
        key={`edit-${editingProduct?.id ?? 'none'}`}
        open={!!editingProduct}
        onOpenChange={(open) => {
          if (!open) setEditingProduct(undefined);
        }}
        product={editingProduct}
        ingredients={ingredientOptions}
        onSuccess={handleEditSuccess}
      />
    </div>
  );
}
