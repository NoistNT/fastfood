'use client';

import type { IngredientOption, ProductCatalogItem } from '@/modules/products/types';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Lock, PackageOpen, Plus, SearchX } from 'lucide-react';

import {
  DirectoryPageHeader,
  DirectoryTableCard,
  DirectoryTableEmptyState,
  DirectoryTableGrid,
  DirectoryTablePagination,
  DirectoryTableToolbar,
  exportDirectoryCSV,
  useDirectoryTable,
} from '@/modules/core/components/data-table';
import { Button } from '@/modules/core/ui/button';
import { ProductActionsCell } from '@/modules/dashboard/components/product-actions-cell';
import { ProductAvailabilityBadge } from '@/modules/dashboard/components/product-availability-badge';
import { ProductDescription } from '@/modules/dashboard/components/product-description';
import { ProductFormDialog } from '@/modules/dashboard/components/product-form-dialog';
import { ProductIngredients } from '@/modules/dashboard/components/product-ingredients';
import { createColumns } from '@/modules/dashboard/components/products-columns';
import { formatMoney } from '@/lib/money';
import { isAbortError, requestJson } from '@/modules/core/lib/api-client';
import { parseProductsList } from '@/modules/dashboard/client-contracts';
import { toast } from '@/modules/core/hooks/use-toast';
import { TableSkeleton } from '@/modules/core/ui/skeleton-components/table';

interface ProductsDashboardProps {
  initialProducts: ProductCatalogItem[];
  ingredients: IngredientOption[];
  canManage: boolean;
}

export function ProductsDashboard({
  initialProducts,
  ingredients,
  canManage,
}: ProductsDashboardProps) {
  const t = useTranslations('Features.dashboard.products');
  const tTable = useTranslations('Common.table');
  const tCommon = useTranslations('Common');
  const [products, setProducts] = useState<ProductCatalogItem[]>(initialProducts);
  const [search, setSearch] = useState('');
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

  const handleArchived = useCallback((productId: number) => {
    setProducts((current) =>
      current.map((product) =>
        product.id === productId ? { ...product, available: false } : product
      )
    );
  }, []);

  const handleEditProduct = useCallback((product: ProductCatalogItem) => {
    setEditingProduct(product);
  }, []);

  const filteredProducts = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return products;
    return products.filter((product) =>
      [product.name, product.description ?? '', product.ingredients.join(' ')]
        .join(' ')
        .toLowerCase()
        .includes(query)
    );
  }, [products, search]);

  const handleExportProductsCSV = () => {
    exportDirectoryCSV({
      rows: filteredProducts,
      filename: 'products.csv',
      columns: [
        { header: tTable('columns.name'), value: (product) => product.name },
        { header: tTable('columns.description'), value: (product) => product.description },
        { header: tTable('columns.price'), value: (product) => formatMoney(product.price) },
        {
          header: tTable('columns.ingredients'),
          value: (product) => product.ingredients.join(', '),
        },
        {
          header: tTable('columns.status'),
          value: (product) =>
            tCommon(
              product.available ? 'status.products.available' : 'status.products.unavailable'
            ),
        },
      ],
    });
  };

  const columns = useMemo(
    () =>
      createColumns({
        tTable,
        canManage,
        onEdit: handleEditProduct,
        onArchived: handleArchived,
      }),
    [tTable, canManage, handleEditProduct, handleArchived]
  );
  const table = useDirectoryTable({ columns, data: filteredProducts });

  const clearSearch = () => {
    setSearch('');
    table.resetPage();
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

  const addProductButton = (
    <Button
      type="button"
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
  );

  return (
    <div className="space-y-6">
      <DirectoryPageHeader
        title={t('title')}
        description={t('description')}
      />

      {!canManage && (
        <div className="flex items-center gap-2 rounded-xl border bg-card px-4 py-3 text-sm text-muted-foreground">
          <Lock
            className="size-4 shrink-0"
            aria-hidden="true"
          />
          <p role="status">{t('readOnlyNotice')}</p>
        </div>
      )}

      <DirectoryTableToolbar
        table={table}
        search={{
          value: search,
          onChange: setSearch,
          placeholder: t('search.placeholder'),
        }}
        onExportCSV={handleExportProductsCSV}
        actions={
          canManage ? (
            <Button
              type="button"
              size="sm"
              onClick={() => setIsCreateDialogOpen(true)}
            >
              <Plus
                className="size-4"
                aria-hidden="true"
              />
              {t('addProduct')}
            </Button>
          ) : undefined
        }
      />

      {filteredProducts.length === 0 ? (
        products.length === 0 ? (
          <DirectoryTableEmptyState
            variant="dashed"
            icon={
              <PackageOpen
                className="size-8 text-muted-foreground"
                aria-hidden="true"
              />
            }
            message={t('empty')}
            action={canManage ? addProductButton : undefined}
          />
        ) : (
          <DirectoryTableEmptyState
            variant="dashed"
            icon={
              <SearchX
                className="size-8 text-muted-foreground"
                aria-hidden="true"
              />
            }
            message={t('noResults')}
            action={
              <div className="flex flex-wrap items-center justify-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={clearSearch}
                >
                  {t('search.clear')}
                </Button>
                {canManage && addProductButton}
              </div>
            }
          />
        )
      ) : (
        <>
          <DirectoryTableCard>
            <div className="hidden xl:block">
              <DirectoryTableGrid
                table={table}
                label={t('title')}
              />
            </div>

            <ul className="divide-y xl:hidden">
              {table.rows.map((row) => {
                const product = row.original;
                return (
                  <li
                    key={product.id}
                    className="space-y-3 p-4"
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
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono text-sm font-semibold">
                        {formatMoney(product.price)}
                      </span>
                      <ProductIngredients ingredients={product.ingredients} />
                    </div>
                    {canManage && (
                      <div className="flex justify-end border-t pt-3">
                        <ProductActionsCell
                          product={product}
                          onEdit={handleEditProduct}
                          onArchived={handleArchived}
                        />
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </DirectoryTableCard>

          <DirectoryTablePagination
            table={table}
            pageInfo={t('pageInfo', {
              page: table.page,
              totalPages: table.totalPages,
              total: table.totalRows,
            })}
          />
        </>
      )}

      {canManage && (
        <>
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
        </>
      )}
    </div>
  );
}
