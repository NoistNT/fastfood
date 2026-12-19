'use client';

import type { InventoryItem } from '@/modules/dashboard/inventory-queries';

import { useLocale, useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
import { Plus, Search, MoreHorizontal, Edit, Trash2, Download, PackageOpen } from 'lucide-react';

import { useAuth } from '@/modules/auth/context/auth-context';
import { Button } from '@/modules/core/ui/button';
import { ConfirmationDialog } from '@/modules/core/ui/confirmation-dialog';
import { Input } from '@/modules/core/ui/input';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/modules/core/ui/table';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/modules/core/ui/dropdown-menu';
import { Badge } from '@/modules/core/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/modules/core/ui/card';
import { useCSRFToken } from '@/modules/core/hooks/use-csrf-token';
import { hasAdminRole } from '@/lib/auth/roles';
import { formatDate } from '@/lib/dates';
import { toast } from '@/modules/core/hooks/use-toast';
import { exportToCSV } from '@/lib/utils';
import { AdjustStockDialog } from '@/modules/dashboard/components/adjust-stock-dialog';
import { IngredientFormDialog } from '@/modules/dashboard/components/ingredient-form-dialog';

type InventoryTableItem = InventoryItem & { status: 'normal' | 'low' | 'out' };

interface InventoryTableProps {
  initialItems: InventoryItem[];
}

export function InventoryTable({ initialItems }: InventoryTableProps) {
  const t = useTranslations('Features.dashboard.inventory');
  const locale = useLocale();
  const router = useRouter();
  const { getToken } = useCSRFToken();
  const { user } = useAuth();
  const isAdmin = hasAdminRole(user?.roles);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<InventoryItem | null>(null);
  const [adjustingItem, setAdjustingItem] = useState<InventoryItem | null>(null);
  const [deletingItem, setDeletingItem] = useState<InventoryItem | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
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

  const statusLabel = (status: InventoryTableItem['status']) =>
    status === 'out'
      ? t('inventoryTable.status.outOfStock')
      : status === 'low'
        ? t('inventoryTable.status.lowStock')
        : t('inventoryTable.status.inStock');

  const statusVariant = (status: InventoryTableItem['status']) =>
    status === 'out' ? 'destructive' : status === 'low' ? 'warning' : 'success';

  const handleExportCSV = () => {
    exportToCSV(filteredItems, 'inventory.csv');
  };

  const handleDelete = async () => {
    if (!deletingItem) return;
    setIsDeleting(true);
    try {
      const csrfToken = await getToken();
      const response = await fetch(`/api/ingredients/${deletingItem.ingredientId}`, {
        method: 'DELETE',
        headers: {
          ...(csrfToken ? { 'x-csrf-token': csrfToken } : {}),
        },
      });
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error?.message ?? t('inventoryTable.deleteIngredient.failed'));
      }
      toast({ title: t('toast.deleted') });
      setDeletingItem(null);
      router.refresh();
    } catch (error) {
      toast({
        title: t('inventoryTable.deleteIngredient.failed'),
        description: error instanceof Error ? error.message : undefined,
        variant: 'destructive',
      });
    } finally {
      setIsDeleting(false);
    }
  };

  const renderActions = (item: InventoryTableItem) => (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={t('inventoryTable.openMenu', { name: item.ingredientName })}
        >
          <MoreHorizontal
            className="h-4 w-4"
            aria-hidden="true"
          />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {isAdmin && (
          <DropdownMenuItem
            onSelect={() => {
              setEditingItem(item);
              setDialogOpen(true);
            }}
          >
            <Edit className="h-4 w-4" />
            {t('inventoryTable.actions.edit')}
          </DropdownMenuItem>
        )}
        <DropdownMenuItem onSelect={() => setAdjustingItem(item)}>
          <Plus className="h-4 w-4" />
          {t('inventoryTable.actions.adjustStock')}
        </DropdownMenuItem>
        {isAdmin && (
          <DropdownMenuItem
            className="text-destructive focus:text-destructive"
            onSelect={() => setDeletingItem(item)}
          >
            <Trash2 className="h-4 w-4" />
            {t('inventoryTable.actions.delete')}
          </DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="space-y-1.5">
            <CardTitle>{t('inventoryTable.title')}</CardTitle>
            <CardDescription>{t('inventoryTable.description')}</CardDescription>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
            <div className="relative w-full sm:w-64">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder={t('inventoryTable.search')}
                aria-label={t('inventoryTable.search')}
                className="pl-8"
              />
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                onClick={handleExportCSV}
                variant="outline"
              >
                <Download
                  className="h-4 w-4"
                  aria-hidden="true"
                />
                {t('inventoryTable.exportCsv')}
              </Button>
              {isAdmin && (
                <Button
                  onClick={() => {
                    setEditingItem(null);
                    setDialogOpen(true);
                  }}
                >
                  <Plus
                    className="h-4 w-4"
                    aria-hidden="true"
                  />
                  {t('inventoryTable.addItem')}
                </Button>
              )}
            </div>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {filteredItems.length === 0 ? (
          <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed px-4 py-10 text-center">
            <PackageOpen
              className="size-8 text-muted-foreground"
              aria-hidden="true"
            />
            <p className="text-sm text-muted-foreground">
              {items.length === 0 ? t('inventoryTable.noItems') : t('inventoryTable.noResults')}
            </p>
            {items.length === 0 && isAdmin ? (
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  setEditingItem(null);
                  setDialogOpen(true);
                }}
              >
                <Plus
                  className="h-4 w-4"
                  aria-hidden="true"
                />
                {t('inventoryTable.addItem')}
              </Button>
            ) : (
              search.trim() !== '' && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setSearch('')}
                >
                  {t('inventoryTable.clearSearch')}
                </Button>
              )
            )}
          </div>
        ) : (
          <>
            <div className="hidden md:block">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t('inventoryTable.columns.ingredient')}</TableHead>
                    <TableHead className="text-right">
                      {t('inventoryTable.columns.currentStock')}
                    </TableHead>
                    <TableHead className="text-right">
                      {t('inventoryTable.columns.minThreshold')}
                    </TableHead>
                    <TableHead>{t('inventoryTable.columns.unit')}</TableHead>
                    <TableHead>{t('inventoryTable.columns.status')}</TableHead>
                    <TableHead>{t('inventoryTable.columns.lastUpdated')}</TableHead>
                    <TableHead className="w-12" />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredItems.map((item) => (
                    <TableRow key={item.id}>
                      <TableCell className="font-medium">{item.ingredientName}</TableCell>
                      <TableCell className="text-right font-mono">{item.quantity}</TableCell>
                      <TableCell className="text-right font-mono">{item.minThreshold}</TableCell>
                      <TableCell>{item.unit}</TableCell>
                      <TableCell>
                        <Badge variant={statusVariant(item.status)}>
                          {statusLabel(item.status)}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {formatDate(new Date(item.lastUpdated), { locale })}
                      </TableCell>
                      <TableCell className="text-right">{renderActions(item)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>

            <ul className="space-y-2 md:hidden">
              {filteredItems.map((item) => (
                <li
                  key={item.id}
                  className="rounded-lg border p-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-medium">{item.ingredientName}</p>
                      <p className="text-xs text-muted-foreground">
                        {t('inventoryTable.columns.lastUpdated')}:{' '}
                        {formatDate(new Date(item.lastUpdated), { locale })}
                      </p>
                    </div>
                    <div className="flex items-center gap-1">
                      <Badge variant={statusVariant(item.status)}>{statusLabel(item.status)}</Badge>
                      {renderActions(item)}
                    </div>
                  </div>
                  <dl className="mt-3 grid grid-cols-3 gap-2 text-xs">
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
                      <dt className="text-muted-foreground">{t('inventoryTable.columns.unit')}</dt>
                      <dd className="font-medium">{item.unit}</dd>
                    </div>
                  </dl>
                </li>
              ))}
            </ul>
          </>
        )}
      </CardContent>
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
        onConfirm={() => void handleDelete()}
        isLoading={isDeleting}
      />
    </Card>
  );
}
