'use client';

import type { IngredientOption, ProductCatalogItem } from '@/modules/products/types';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { Lock, PackageOpen, Plus, SearchX } from 'lucide-react';

import {
  DirectoryPageHeader,
  DirectoryTableEmptyState,
  DirectoryTableGrid,
  DirectoryTablePagination,
  DirectoryTableToolbar,
  exportDirectoryCSV,
  useDirectoryTable,
} from '@/modules/core/components/data-table';
import { Button } from '@/modules/core/ui/button';
import { ToastAction } from '@/modules/core/ui/toast';
import { ProductArchiveSheet } from '@/modules/dashboard/components/product-archive-sheet';
import { ProductCatalogActionsSheet } from '@/modules/dashboard/components/product-catalog-actions-sheet';
import { ProductFormDialog } from '@/modules/dashboard/components/product-form-dialog';
import { ProductFormSheet } from '@/modules/dashboard/components/product-form-sheet';
import {
  type ProductStatusFilter,
  ProductsMobileCatalog,
} from '@/modules/dashboard/components/products-mobile-catalog';
import { createColumns } from '@/modules/dashboard/components/products-columns';
import { isAbortError, mutateJson, requestJson } from '@/modules/core/lib/api-client';
import { parseProductsList } from '@/modules/dashboard/client-contracts';
import { toast } from '@/modules/core/hooks/use-toast';
import { TableSkeleton } from '@/modules/core/ui/skeleton-components/table';

interface ProductsDashboardProps {
  initialProducts: ProductCatalogItem[];
  ingredients: IngredientOption[];
  canManage: boolean;
}

type MobileFormState = { mode: 'create' } | { mode: 'edit'; product: ProductCatalogItem } | null;

export function ProductsDashboard({
  initialProducts,
  ingredients,
  canManage,
}: ProductsDashboardProps) {
  const t = useTranslations('Features.dashboard.products');
  const tTable = useTranslations('Common.table');
  const tCommon = useTranslations('Common');
  const locale = useLocale();
  const [products, setProducts] = useState<ProductCatalogItem[]>(initialProducts);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<ProductStatusFilter>('all');
  const [loading, setLoading] = useState(false);
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<ProductCatalogItem | undefined>();
  const [mobileForm, setMobileForm] = useState<MobileFormState>(null);
  const [archiveTarget, setArchiveTarget] = useState<ProductCatalogItem | null>(null);
  const [actionsSheetOpen, setActionsSheetOpen] = useState(false);
  const [expandedIds, setExpandedIds] = useState<Set<number>>(() => new Set());
  const [pendingAvailabilityIds, setPendingAvailabilityIds] = useState<Set<number>>(
    () => new Set()
  );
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

  const setAvailability = useCallback((productId: number, available: boolean) => {
    setProducts((current) =>
      current.map((product) => (product.id === productId ? { ...product, available } : product))
    );
  }, []);

  const setAvailabilityPending = useCallback((productId: number, pending: boolean) => {
    setPendingAvailabilityIds((current) => {
      const next = new Set(current);
      if (pending) next.add(productId);
      else next.delete(productId);
      return next;
    });
  }, []);

  const toggleExpanded = useCallback((productId: number) => {
    setExpandedIds((current) => {
      const next = new Set(current);
      if (next.has(productId)) next.delete(productId);
      else next.add(productId);
      return next;
    });
  }, []);

  const undoAvailability = useCallback(
    async (
      product: ProductCatalogItem,
      target: boolean,
      failedState: boolean,
      failureTitle: string
    ) => {
      setAvailabilityPending(product.id, true);
      setAvailability(product.id, target);
      try {
        await mutateJson(`/api/products/${product.id}`, {
          method: 'PATCH',
          json: { available: target },
          fallbackErrorMessage: failureTitle,
        });
        toast({
          title: target
            ? t('availability.markedAvailable', { name: product.name })
            : t('availability.markedUnavailable', { name: product.name }),
        });
      } catch (error) {
        setAvailability(product.id, failedState);
        toast({
          title: failureTitle,
          description: error instanceof Error ? error.message : undefined,
          variant: 'destructive',
        });
      } finally {
        setAvailabilityPending(product.id, false);
      }
    },
    [setAvailability, setAvailabilityPending, t]
  );

  const handleAvailabilityChange = useCallback(
    (product: ProductCatalogItem, available: boolean) => {
      if (product.available === available) return;
      const previous = product.available;
      setAvailabilityPending(product.id, true);
      setAvailability(product.id, available);
      void (async () => {
        try {
          await mutateJson(`/api/products/${product.id}`, {
            method: 'PATCH',
            json: { available },
            fallbackErrorMessage: t('availability.updateFailed'),
          });
          toast({
            title: available
              ? t('availability.markedAvailable', { name: product.name })
              : t('availability.markedUnavailable', { name: product.name }),
            action: (
              <ToastAction
                altText={t('undo')}
                className="border-transparent text-link hover:bg-link/10 hover:text-link"
                onClick={() => {
                  void undoAvailability(
                    product,
                    previous,
                    available,
                    t('availability.updateFailed')
                  );
                }}
              >
                {t('undo')}
              </ToastAction>
            ),
          });
        } catch (error) {
          setAvailability(product.id, previous);
          toast({
            title: t('availability.updateFailed'),
            description: error instanceof Error ? error.message : undefined,
            variant: 'destructive',
          });
        } finally {
          setAvailabilityPending(product.id, false);
        }
      })();
    },
    [setAvailability, setAvailabilityPending, t, undoAvailability]
  );

  const handleMobileArchive = useCallback(
    async (product: ProductCatalogItem) => {
      setAvailabilityPending(product.id, true);
      try {
        await mutateJson(`/api/products/${product.id}/delete`, {
          method: 'DELETE',
          fallbackErrorMessage: t('archive.failed'),
        });
        setAvailability(product.id, false);
        toast({
          title: t('archive.success'),
          action: (
            <ToastAction
              altText={t('undo')}
              className="border-transparent text-link hover:bg-link/10 hover:text-link"
              onClick={() => {
                void undoAvailability(product, true, false, t('archive.failed'));
              }}
            >
              {t('undo')}
            </ToastAction>
          ),
        });
        return true;
      } catch (error) {
        toast({
          title: t('archive.failed'),
          description: error instanceof Error ? error.message : t('archive.failed'),
          variant: 'destructive',
        });
        return false;
      } finally {
        setAvailabilityPending(product.id, false);
      }
    },
    [setAvailability, setAvailabilityPending, t, undoAvailability]
  );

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

  const counts = useMemo(() => {
    const available = filteredProducts.filter((product) => product.available).length;
    return {
      all: filteredProducts.length,
      available,
      unavailable: filteredProducts.length - available,
    } satisfies Record<ProductStatusFilter, number>;
  }, [filteredProducts]);

  const mobileVisibleProducts = useMemo(() => {
    if (statusFilter === 'all') return filteredProducts;
    return filteredProducts.filter((product) =>
      statusFilter === 'available' ? product.available : !product.available
    );
  }, [filteredProducts, statusFilter]);

  const columns = useMemo(
    () =>
      createColumns({
        tTable,
        tCommon,
        locale,
        canManage,
        onEdit: handleEditProduct,
        onArchived: handleArchived,
      }),
    [tTable, tCommon, locale, canManage, handleEditProduct, handleArchived]
  );
  const table = useDirectoryTable({ columns, data: filteredProducts });

  const handleExportProductsCSV = () => {
    exportDirectoryCSV({
      rows: filteredProducts,
      filename: 'products.csv',
      columns,
    });
  };

  const handleExportMobileCSV = () => {
    exportDirectoryCSV({
      rows: mobileVisibleProducts,
      filename: 'products.csv',
      columns,
    });
  };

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

  const addProductButton = (variant: 'default' | 'outline' = 'default') => (
    <Button
      type="button"
      size="sm"
      variant={variant}
      onClick={() => setIsCreateDialogOpen(true)}
    >
      <Plus
        className="size-4"
        aria-hidden="true"
      />
      {t('addProduct')}
    </Button>
  );

  const readOnlyNotice = (
    <div className="flex items-center gap-2 rounded-xl border bg-card px-4 py-3 text-sm text-muted-foreground">
      <Lock
        className="size-4 shrink-0"
        aria-hidden="true"
      />
      <p role="status">{t('readOnlyNotice')}</p>
    </div>
  );

  const desktopEmptyState =
    products.length === 0 ? (
      <DirectoryTableEmptyState
        icon={
          <PackageOpen
            className="size-8 text-muted-foreground"
            aria-hidden="true"
          />
        }
        message={canManage ? t('empty') : t('emptyReadOnly')}
        action={canManage ? addProductButton('outline') : undefined}
      />
    ) : (
      <DirectoryTableEmptyState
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
            {canManage && addProductButton('outline')}
          </div>
        }
      />
    );

  return (
    <div>
      <div
        className="hidden space-y-6 xl:block"
        data-testid="products-desktop"
      >
        <DirectoryPageHeader
          title={t('title')}
          description={t('description')}
        />

        {!canManage && readOnlyNotice}

        <DirectoryTableToolbar
          table={table}
          search={{
            value: search,
            onChange: setSearch,
            placeholder: t('search.placeholder'),
            label: t('search.label'),
          }}
          onExportCSV={handleExportProductsCSV}
          actions={canManage ? addProductButton() : undefined}
        />

        {filteredProducts.length === 0 ? (
          desktopEmptyState
        ) : (
          <>
            <div className="overflow-hidden rounded-xl border bg-card">
              <DirectoryTableGrid
                table={table}
                label={t('title')}
              />
            </div>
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
      </div>

      <div
        className="-mx-4 -mt-4 -mb-4 sm:-mx-6 sm:-mt-6 sm:-mb-6 xl:hidden"
        data-testid="products-mobile"
      >
        <ProductsMobileCatalog
          catalogSize={products.length}
          search={search}
          onSearchChange={setSearch}
          searchMatches={filteredProducts}
          visibleProducts={mobileVisibleProducts}
          statusFilter={statusFilter}
          onStatusFilterChange={setStatusFilter}
          counts={counts}
          canManage={canManage}
          locale={locale}
          expandedIds={expandedIds}
          pendingAvailabilityIds={pendingAvailabilityIds}
          onToggleExpanded={toggleExpanded}
          onAvailabilityChange={handleAvailabilityChange}
          onEdit={(product) => setMobileForm({ mode: 'edit', product })}
          onArchive={(product) => setArchiveTarget(product)}
          onOpenActions={() => setActionsSheetOpen(true)}
          onClearSearch={clearSearch}
          onShowAll={() => setStatusFilter('all')}
        />

        {canManage && (
          <div className="sticky -bottom-4 z-20 border-t bg-card px-4 py-3 sm:-bottom-6 sm:px-6">
            {/* Negative inset cancels main padding so the dock stays flush. */}
            <Button
              type="button"
              className="w-full"
              onClick={() => setMobileForm({ mode: 'create' })}
            >
              <Plus
                className="size-4"
                aria-hidden="true"
              />
              {t('addProduct')}
            </Button>
          </div>
        )}
      </div>

      <ProductCatalogActionsSheet
        open={actionsSheetOpen}
        onOpenChange={setActionsSheetOpen}
        count={mobileVisibleProducts.length}
        onExport={handleExportMobileCSV}
      />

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

          {mobileForm && (
            <ProductFormSheet
              key={
                mobileForm.mode === 'edit'
                  ? `mobile-edit-${mobileForm.product.id}`
                  : 'mobile-create'
              }
              open
              onOpenChange={(open) => {
                if (!open) setMobileForm(null);
              }}
              product={mobileForm.mode === 'edit' ? mobileForm.product : undefined}
              ingredients={ingredients}
              onSuccess={fetchProducts}
            />
          )}

          {archiveTarget && (
            <ProductArchiveSheet
              open
              onOpenChange={(open) => {
                if (!open) setArchiveTarget(null);
              }}
              product={archiveTarget}
              onConfirm={handleMobileArchive}
            />
          )}
        </>
      )}
    </div>
  );
}
