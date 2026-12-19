'use client';

import type { IngredientOption, ProductCatalogItem } from '@/modules/products/types';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { PackageOpen, Plus } from 'lucide-react';

import {
  DirectoryTableEmptyState,
  DirectoryTableGrid,
  DirectoryTablePagination,
  DirectoryTableToolbar,
  useDirectoryTable,
} from '@/modules/core/components/data-table';
import { Button } from '@/modules/core/ui/button';
import { ProductActionsCell } from '@/modules/dashboard/components/product-actions-cell';
import { ProductAvailabilityBadge } from '@/modules/dashboard/components/product-availability-badge';
import { ProductDescription } from '@/modules/dashboard/components/product-description';
import { ProductFormDialog } from '@/modules/dashboard/components/product-form-dialog';
import { ProductIngredients } from '@/modules/dashboard/components/product-ingredients';
import { createColumns } from '@/modules/dashboard/components/products-columns';
import { exportToCSV } from '@/lib/utils';
import { formatMoney } from '@/lib/money';
import { isAbortError, requestJson } from '@/modules/core/lib/api-client';
import { parseProductsList } from '@/modules/dashboard/client-contracts';
import { toast } from '@/modules/core/hooks/use-toast';
import { TableSkeleton } from '@/modules/core/ui/skeleton-components/table';

interface ProductsDashboardProps {
  initialProducts: ProductCatalogItem[];
  ingredients: IngredientOption[];
}

export function ProductsDashboard({ initialProducts, ingredients }: ProductsDashboardProps) {
  const t = useTranslations('Features.dashboard.products');
  const tTable = useTranslations('Common.table');
  const [products, setProducts] = useState<ProductCatalogItem[]>(initialProducts);
  const [loading, setLoading] = useState(false);
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<ProductCatalogItem | undefined>();
  const requestIdRef = useRef(0);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      requestIdRef.current += 1;
      abortRef.current?.abort();
    };
  }, []);

  const fetchProducts = async () => {
    const requestId = requestIdRef.current + 1;
    requestIdRef.current = requestId;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    try {
      setLoading(true);
      const data = await requestJson('/api/products', {
        signal: controller.signal,
        parse: parseProductsList,
        fallbackErrorMessage: t('loadFailed'),
      });
      if (requestIdRef.current !== requestId) return;
      setProducts(data);
    } catch (error) {
      if (requestIdRef.current !== requestId || isAbortError(error)) return;
      toast({
        title: t('loadFailed'),
        variant: 'destructive',
      });
    } finally {
      if (requestIdRef.current === requestId) {
        abortRef.current = null;
        setLoading(false);
      }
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

  const columns = useMemo(
    () => createColumns(setEditingProduct, tTable),
    [setEditingProduct, tTable]
  );
  const table = useDirectoryTable({ columns, data: products });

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

      {products.length === 0 ? (
        <DirectoryTableEmptyState
          variant="dashed"
          icon={
            <PackageOpen
              className="size-8 text-muted-foreground"
              aria-hidden="true"
            />
          }
          message={t('empty')}
          action={
            <Button
              size="sm"
              variant="outline"
              onClick={() => setIsCreateDialogOpen(true)}
            >
              <Plus
                className="size-4"
                aria-hidden="true"
              />
              {t('addProduct')}
            </Button>
          }
        />
      ) : (
        <>
          <div className="hidden overflow-hidden rounded-lg border border-border bg-card px-2 py-0 md:block">
            <div>
              <DirectoryTableToolbar
                table={table}
                onExportCSV={handleExportProductsCSV}
              />
              <div className="overflow-hidden rounded-md border">
                <DirectoryTableGrid table={table} />
              </div>
              <DirectoryTablePagination table={table} />
            </div>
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
                  <span className="font-mono text-sm font-semibold">
                    {formatMoney(product.price)}
                  </span>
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
        </>
      )}

      <ProductFormDialog
        key={`create-${isCreateDialogOpen}`}
        open={isCreateDialogOpen}
        onOpenChange={setIsCreateDialogOpen}
        ingredients={ingredients}
        onSuccess={handleCreateSuccess}
      />

      <ProductFormDialog
        key={`edit-${editingProduct?.id ?? 'none'}`}
        open={!!editingProduct}
        onOpenChange={(open) => {
          if (!open) setEditingProduct(undefined);
        }}
        product={editingProduct}
        ingredients={ingredients}
        onSuccess={handleEditSuccess}
      />
    </div>
  );
}
