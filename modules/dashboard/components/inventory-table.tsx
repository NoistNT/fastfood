'use client';

import type { InventoryItem } from '@/modules/dashboard/inventory-queries';
import type { InventoryTableItem } from '@/modules/dashboard/components/inventory-columns';

import { useLocale, useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { useCallback, useMemo, useState } from 'react';
import { PackageOpen, Pencil, Plus, SearchX, SlidersHorizontal, Trash2 } from 'lucide-react';

import { useAuth } from '@/modules/auth/context/auth-context';
import { Button } from '@/modules/core/ui/button';
import { Badge } from '@/modules/core/ui/badge';
import { ConfirmationDialog } from '@/modules/core/ui/confirmation-dialog';
import { DirectoryRowActions } from '@/modules/core/components/data-table-row-actions';
import {
  DirectoryTableCard,
  DirectoryTableEmptyState,
  DirectoryTableGrid,
  DirectoryTablePagination,
  DirectoryTableToolbar,
  exportDirectoryCSV,
  useDirectoryTable,
} from '@/modules/core/components/data-table';
import { mutateJson } from '@/modules/core/lib/api-client';
import { hasAdminRole } from '@/lib/auth/roles';
import { formatDate } from '@/lib/dates';
import { toast } from '@/modules/core/hooks/use-toast';
import { AdjustStockDialog } from '@/modules/dashboard/components/adjust-stock-dialog';
import { IngredientFormDialog } from '@/modules/dashboard/components/ingredient-form-dialog';
import {
  createColumns,
  inventoryStatusLabel,
  inventoryStatusVariant,
} from '@/modules/dashboard/components/inventory-columns';

interface InventoryTableProps {
  initialItems: InventoryItem[];
}

export function InventoryTable({ initialItems }: InventoryTableProps) {
  const t = useTranslations('Features.dashboard.inventory');
  const tTable = useTranslations('Common.table');
  const locale = useLocale();
  const router = useRouter();
  const { user } = useAuth();
  const isAdmin = hasAdminRole(user?.roles);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<InventoryItem | null>(null);
  const [adjustingItem, setAdjustingItem] = useState<InventoryItem | null>(null);
  const [deletingItem, setDeletingItem] = useState<InventoryItem | null>(null);
  const [search, setSearch] = useState('');

  const items: InventoryTableItem[] = useMemo(
    () =>
      initialItems.map((item) => {
        let status: 'normal' | 'low' | 'out' = 'normal';
        if (item.quantity === 0) {
          status = 'out';
        } else if (item.quantity <= item.minThreshold) {
          status = 'low';
        }
        return { ...item, status };
      }),
    [initialItems]
  );

  const filteredItems = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return items;
    return items.filter(
      (item) =>
        item.ingredientName.toLowerCase().includes(query) || item.unit.toLowerCase().includes(query)
    );
  }, [items, search]);

  const handleDelete = async (): Promise<boolean> => {
    if (!deletingItem) return false;
    try {
      await mutateJson(`/api/ingredients/${deletingItem.ingredientId}`, {
        method: 'DELETE',
        fallbackErrorMessage: t('inventoryTable.deleteIngredient.failed'),
      });
      toast({ title: t('toast.deleted') });
      router.refresh();
      return true;
    } catch (error) {
      toast({
        title: t('inventoryTable.deleteIngredient.failed'),
        description: error instanceof Error ? error.message : undefined,
        variant: 'destructive',
      });
      return false;
    }
  };

  const renderActions = useCallback(
    (item: InventoryTableItem) => {
      const actions = [
        ...(isAdmin
          ? [
              {
                id: 'edit',
                label: t('inventoryTable.actions.edit'),
                icon: (
                  <Pencil
                    className="size-4"
                    aria-hidden="true"
                  />
                ),
                onSelect: () => {
                  setEditingItem(item);
                  setDialogOpen(true);
                },
              },
            ]
          : []),
        {
          id: 'adjust',
          label: t('inventoryTable.actions.adjustStock'),
          icon: (
            <SlidersHorizontal
              className="size-4"
              aria-hidden="true"
            />
          ),
          onSelect: () => setAdjustingItem(item),
        },
        ...(isAdmin
          ? [
              {
                id: 'delete',
                label: t('inventoryTable.actions.delete'),
                icon: (
                  <Trash2
                    className="size-4"
                    aria-hidden="true"
                  />
                ),
                onSelect: () => setDeletingItem(item),
                destructive: true,
              },
            ]
          : []),
      ];

      return (
        <DirectoryRowActions
          label={t('inventoryTable.openMenu', { name: item.ingredientName })}
          actions={actions}
        />
      );
    },
    [isAdmin, t]
  );

  const columns = useMemo(
    () =>
      createColumns({
        t,
        tTable,
        locale,
        renderActions,
      }),
    [t, tTable, locale, renderActions]
  );
  const table = useDirectoryTable({ columns, data: filteredItems });

  const clearSearch = () => {
    setSearch('');
    table.resetPage();
  };

  const handleExportCSV = () => {
    exportDirectoryCSV({
      rows: filteredItems,
      filename: 'inventory.csv',
      columns: [
        {
          header: t('inventoryTable.columns.ingredient'),
          value: (item) => item.ingredientName,
        },
        {
          header: t('inventoryTable.columns.currentStock'),
          value: (item) => item.quantity,
        },
        {
          header: t('inventoryTable.columns.minThreshold'),
          value: (item) => item.minThreshold,
        },
        { header: t('inventoryTable.columns.unit'), value: (item) => item.unit },
        {
          header: t('inventoryTable.columns.status'),
          value: (item) => inventoryStatusLabel(t, item.status),
        },
        {
          header: t('inventoryTable.columns.lastUpdated'),
          value: (item) => formatDate(new Date(item.lastUpdated), { locale }),
        },
      ],
    });
  };

  const addIngredientButton = (
    <Button
      type="button"
      variant="outline"
      size="sm"
      onClick={() => {
        setEditingItem(null);
        setDialogOpen(true);
      }}
    >
      <Plus
        className="size-4"
        aria-hidden="true"
      />
      {t('inventoryTable.addItem')}
    </Button>
  );

  return (
    <div className="space-y-6">
      <DirectoryTableToolbar
        table={table}
        search={{
          value: search,
          onChange: setSearch,
          placeholder: t('inventoryTable.search'),
        }}
        onExportCSV={handleExportCSV}
        actions={
          isAdmin ? (
            <Button
              type="button"
              size="sm"
              onClick={() => {
                setEditingItem(null);
                setDialogOpen(true);
              }}
            >
              <Plus
                className="size-4"
                aria-hidden="true"
              />
              {t('inventoryTable.addItem')}
            </Button>
          ) : undefined
        }
      />

      {filteredItems.length === 0 ? (
        items.length === 0 ? (
          <DirectoryTableEmptyState
            variant="dashed"
            icon={
              <PackageOpen
                className="size-8 text-muted-foreground"
                aria-hidden="true"
              />
            }
            message={t('inventoryTable.noItems')}
            action={isAdmin ? addIngredientButton : undefined}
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
            message={t('inventoryTable.noResults')}
            action={
              <div className="flex flex-wrap items-center justify-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={clearSearch}
                >
                  {t('inventoryTable.clearSearch')}
                </Button>
                {isAdmin && addIngredientButton}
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
                const item = row.original;
                return (
                  <li
                    key={item.id}
                    className="space-y-3 p-4"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-medium">{item.ingredientName}</p>
                        <p className="text-xs text-muted-foreground">
                          {t('inventoryTable.columns.lastUpdated')}:{' '}
                          {formatDate(new Date(item.lastUpdated), { locale })}
                        </p>
                      </div>
                      <div className="flex items-center gap-1">
                        <Badge variant={inventoryStatusVariant(item.status)}>
                          {inventoryStatusLabel(t, item.status)}
                        </Badge>
                        {renderActions(item)}
                      </div>
                    </div>
                    <dl className="grid grid-cols-3 gap-2 text-xs">
                      <div>
                        <dt className="text-muted-foreground">
                          {t('inventoryTable.columns.currentStock')}
                        </dt>
                        <dd className="font-mono font-medium">
                          {item.quantity} {item.unit}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-muted-foreground">
                          {t('inventoryTable.columns.minThreshold')}
                        </dt>
                        <dd className="font-mono font-medium">
                          {item.minThreshold} {item.unit}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-muted-foreground">
                          {t('inventoryTable.columns.unit')}
                        </dt>
                        <dd className="font-medium">{item.unit}</dd>
                      </div>
                    </dl>
                  </li>
                );
              })}
            </ul>
          </DirectoryTableCard>

          <DirectoryTablePagination
            table={table}
            pageInfo={t('inventoryTable.pageInfo', {
              page: table.page,
              totalPages: table.totalPages,
              total: table.totalRows,
            })}
          />
        </>
      )}

      <IngredientFormDialog
        key={editingItem?.ingredientId ?? 'create'}
        open={dialogOpen}
        onOpenChange={(open) => {
          setDialogOpen(open);
          if (!open) setEditingItem(null);
        }}
        item={editingItem}
      />
      <AdjustStockDialog
        item={adjustingItem}
        onOpenChange={(open) => {
          if (!open) setAdjustingItem(null);
        }}
      />
      <ConfirmationDialog
        open={!!deletingItem}
        onOpenChange={(open) => {
          if (!open) setDeletingItem(null);
        }}
        title={t('inventoryTable.deleteIngredient.title')}
        description={t('inventoryTable.deleteIngredient.description', {
          name: deletingItem?.ingredientName ?? '',
        })}
        confirmText={t('inventoryTable.deleteIngredient.confirm')}
        cancelText={t('inventoryTable.deleteIngredient.cancel')}
        onConfirm={handleDelete}
      />
    </div>
  );
}
