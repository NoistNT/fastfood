'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useMemo, useState } from 'react';
import { Plus, Search, MoreHorizontal, Edit, Trash2, Download } from 'lucide-react';

import { TableSkeleton } from '@/modules/core/ui/skeleton-components';
import { Button } from '@/modules/core/ui/button';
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
import { useInventory } from '@/modules/core/hooks/use-api-cache';
import { formatDate } from '@/lib/dates';
import { exportToCSV } from '@/lib/utils';
import { IngredientFormDialog } from '@/modules/dashboard/components/ingredient-form-dialog';

interface InventoryItem {
  id: string;
  ingredientName: string;
  quantity: number;
  minThreshold: number;
  unit: string;
  lastUpdated: string;
  status: 'normal' | 'low' | 'out';
}

export function InventoryTable() {
  const t = useTranslations('Features.dashboard.inventory');
  const locale = useLocale();
  const { data, isPending, isError } = useInventory();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [search, setSearch] = useState('');

  const items: InventoryItem[] = useMemo(
    () =>
      ((data?.data ?? []) as InventoryItem[]).map((item) => {
        let status: 'normal' | 'low' | 'out' = 'normal';
        if (item.quantity === 0) {
          status = 'out';
        } else if (item.quantity <= item.minThreshold) {
          status = 'low';
        }
        return { ...item, status };
      }),
    [data]
  );

  const filteredItems = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return items;
    return items.filter(
      (item) =>
        item.ingredientName.toLowerCase().includes(query) || item.unit.toLowerCase().includes(query)
    );
  }, [items, search]);

  const statusLabel = (status: InventoryItem['status']) =>
    status === 'out'
      ? t('inventoryTable.status.outOfStock')
      : status === 'low'
        ? t('inventoryTable.status.lowStock')
        : t('inventoryTable.status.inStock');

  const statusVariant = (status: InventoryItem['status']) =>
    status === 'out' ? 'destructive' : status === 'low' ? 'warning' : 'success';

  const handleExportCSV = () => {
    exportToCSV(filteredItems, 'inventory.csv');
  };

  if (isPending) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>{t('inventoryTable.title')}</CardTitle>
          <CardDescription>{t('inventoryTable.description')}</CardDescription>
        </CardHeader>
        <CardContent>
          <TableSkeleton
            rows={5}
            columns={4}
          />
        </CardContent>
      </Card>
    );
  }

  if (isError) {
    return (
      <Card>
        <CardContent className="pt-6 text-muted-foreground">
          {t('inventoryTable.loadFailed')}
        </CardContent>
      </Card>
    );
  }

  const renderActions = (item: InventoryItem) => (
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
        <DropdownMenuItem>
          <Edit className="h-4 w-4" />
          {t('inventoryTable.actions.edit')}
        </DropdownMenuItem>
        <DropdownMenuItem>
          <Plus className="h-4 w-4" />
          {t('inventoryTable.actions.adjustStock')}
        </DropdownMenuItem>
        <DropdownMenuItem className="text-destructive focus:text-destructive">
          <Trash2 className="h-4 w-4" />
          {t('inventoryTable.actions.delete')}
        </DropdownMenuItem>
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
              <Button onClick={() => setDialogOpen(true)}>
                <Plus
                  className="h-4 w-4"
                  aria-hidden="true"
                />
                {t('inventoryTable.addItem')}
              </Button>
            </div>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {filteredItems.length === 0 ? (
          <p className="rounded-lg border border-dashed px-4 py-8 text-center text-sm text-muted-foreground">
            {t('inventoryTable.noResults')}
          </p>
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
        open={dialogOpen}
        onOpenChange={setDialogOpen}
      />
    </Card>
  );
}
