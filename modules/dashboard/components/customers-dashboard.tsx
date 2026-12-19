'use client';

import type { ColumnVisibilityState, PaginationState, SortingState } from '@tanstack/react-table';
import type { CustomerRow } from '@/modules/dashboard/components/customers-columns';
import type { DirectoryCustomer } from '@/modules/dashboard/components/customer-form-dialog';

import { useCallback, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { flexRender, useTable } from '@tanstack/react-table';
import { Plus, Search } from 'lucide-react';

import { dataTableFeatures } from '@/modules/core/components/data-table-features';
import { Button } from '@/modules/core/ui/button';
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from '@/modules/core/ui/dropdown-menu';
import { Input } from '@/modules/core/ui/input';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/modules/core/ui/table';
import { CustomerActionsCell } from '@/modules/dashboard/components/customer-actions-cell';
import { CustomerFormDialog } from '@/modules/dashboard/components/customer-form-dialog';
import { CustomerMergeDialog } from '@/modules/dashboard/components/customer-merge-dialog';
import {
  createColumns,
  getCustomerColumnLabels,
} from '@/modules/dashboard/components/customers-columns';
import { normalizePhoneNumber } from '@/lib/phone';
import { exportToCSV } from '@/lib/utils';

interface CustomersDashboardProps {
  initialCustomers: CustomerRow[];
}

const PAGE_SIZE = 10;

function toDirectoryCustomer(customer: CustomerRow): DirectoryCustomer {
  return {
    id: customer.id,
    name: customer.name,
    phoneNumber: customer.phoneNumber,
    address: customer.address,
    notes: customer.notes,
  };
}

export function CustomersDashboard({ initialCustomers }: CustomersDashboardProps) {
  const t = useTranslations('Features.dashboard');
  const tTable = useTranslations('Common.table');
  const router = useRouter();
  const [search, setSearch] = useState('');
  const [sorting, setSorting] = useState<SortingState>([]);
  const [columnVisibility, setColumnVisibility] = useState<ColumnVisibilityState>({});
  const [pagination, setPagination] = useState<PaginationState>({
    pageIndex: 0,
    pageSize: PAGE_SIZE,
  });
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<DirectoryCustomer | null>(null);
  const [mergeOpen, setMergeOpen] = useState(false);
  const [mergingCustomer, setMergingCustomer] = useState<DirectoryCustomer | null>(null);

  const filteredCustomers = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return initialCustomers;
    const digits = normalizePhoneNumber(query);
    const phoneQuery = digits.length > 0 && !/\p{L}/u.test(query);

    return initialCustomers.filter((customer) => {
      const haystack = [customer.name, customer.address, customer.notes]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      if (haystack.includes(query)) return true;
      if (!customer.phoneNumber) return false;
      if (customer.phoneNumber.toLowerCase().includes(query)) return true;
      return Boolean(phoneQuery && normalizePhoneNumber(customer.phoneNumber).includes(digits));
    });
  }, [initialCustomers, search]);

  const handleSearchChange = (value: string) => {
    setSearch(value);
    setPagination((previous) =>
      previous.pageIndex === 0 ? previous : { ...previous, pageIndex: 0 }
    );
  };

  const clearSearch = () => handleSearchChange('');

  const handleExportCSV = () => {
    exportToCSV(filteredCustomers, 'customers.csv');
  };

  const handleNewCustomer = () => {
    setEditingCustomer(null);
    setDialogOpen(true);
  };

  const handleEditCustomer = useCallback((customer: CustomerRow) => {
    setEditingCustomer(toDirectoryCustomer(customer));
    setDialogOpen(true);
  }, []);

  const handleMergeCustomer = useCallback((customer: CustomerRow) => {
    setMergingCustomer(toDirectoryCustomer(customer));
    setMergeOpen(true);
  }, []);

  const columns = useMemo(
    () => createColumns(t, tTable, handleEditCustomer, handleMergeCustomer),
    [t, tTable, handleEditCustomer, handleMergeCustomer]
  );

  const table = useTable({
    features: dataTableFeatures,
    data: filteredCustomers,
    columns,
    state: {
      sorting,
      columnVisibility,
      pagination,
    },
    onSortingChange: setSorting,
    onColumnVisibilityChange: setColumnVisibility,
    onPaginationChange: setPagination,
  });

  const columnLabels = useMemo(() => getCustomerColumnLabels(t), [t]);
  const pageRows = table.getRowModel().rows;
  const pageCount = Math.max(table.getPageCount(), 1);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{t('customers.title')}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{t('customers.description')}</p>
      </div>

      <div
        role="search"
        className="rounded-xl border bg-card p-3"
      >
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-0 flex-1 basis-full sm:min-w-56 sm:basis-auto">
            <Search
              className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              type="search"
              value={search}
              onChange={(event) => handleSearchChange(event.target.value)}
              placeholder={t('customers.search.placeholder')}
              aria-label={t('customers.search.placeholder')}
              className="pl-8"
            />
          </div>
          <div className="flex w-full flex-wrap items-center gap-2 sm:ml-auto sm:w-auto">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleExportCSV}
            >
              {tTable('exportCsv')}
            </Button>
            <div className="hidden md:block">
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                  >
                    {tTable('columnsToggle')}
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  {table
                    .getAllColumns()
                    .filter((column) => column.getCanHide())
                    .map((column) => (
                      <DropdownMenuCheckboxItem
                        key={column.id}
                        className="capitalize"
                        checked={column.getIsVisible()}
                        onCheckedChange={(value) => column.toggleVisibility(!!value)}
                      >
                        {columnLabels[column.id] ?? column.id}
                      </DropdownMenuCheckboxItem>
                    ))}
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
            <Button
              type="button"
              size="sm"
              onClick={handleNewCustomer}
            >
              <Plus
                className="size-3.5"
                aria-hidden="true"
              />
              {t('customers.newPerson')}
            </Button>
          </div>
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border bg-card">
        {filteredCustomers.length === 0 ? (
          <div className="flex flex-col items-center gap-3 px-6 py-16 text-center">
            <p
              role="status"
              aria-live="polite"
              className="text-sm text-muted-foreground"
            >
              {tTable('noResults')}
            </p>
            {search.trim() ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={clearSearch}
              >
                {t('customers.search.clear')}
              </Button>
            ) : (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleNewCustomer}
              >
                <Plus
                  className="size-3.5"
                  aria-hidden="true"
                />
                {t('customers.newPerson')}
              </Button>
            )}
          </div>
        ) : (
          <>
            <div className="hidden md:block">
              <Table>
                <TableHeader>
                  {table.getHeaderGroups().map((headerGroup) => (
                    <TableRow key={headerGroup.id}>
                      {headerGroup.headers.map((header) => (
                        <TableHead key={header.id}>
                          {header.isPlaceholder
                            ? null
                            : flexRender(header.column.columnDef.header, header.getContext())}
                        </TableHead>
                      ))}
                    </TableRow>
                  ))}
                </TableHeader>
                <TableBody>
                  {pageRows.map((row) => (
                    <TableRow key={row.id}>
                      {row.getVisibleCells().map((cell) => (
                        <TableCell key={cell.id}>
                          {flexRender(cell.column.columnDef.cell, cell.getContext())}
                        </TableCell>
                      ))}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>

            <ul className="divide-y md:hidden">
              {pageRows.map((row) => {
                const customer = row.original;
                const hasDetails = [customer.address, customer.notes].some((value) =>
                  Boolean(value?.trim())
                );
                return (
                  <li
                    key={customer.id}
                    className="space-y-3 p-4"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <Link
                          href={`/dashboard/customers/${customer.id}`}
                          className="block truncate font-medium text-primary hover:text-primary/80 hover:underline"
                        >
                          {customer.name}
                        </Link>
                        <p className="mt-0.5 font-mono text-xs text-muted-foreground">
                          {customer.phoneNumber ?? '—'}
                        </p>
                      </div>
                      <CustomerActionsCell
                        customer={customer}
                        onEdit={handleEditCustomer}
                        onMerge={handleMergeCustomer}
                      />
                    </div>
                    {hasDetails && (
                      <dl className="space-y-1 text-xs text-muted-foreground">
                        {customer.address && (
                          <div className="flex gap-1.5">
                            <dt className="shrink-0 font-medium text-foreground/70">
                              {t('customers.table.columns.address')}:
                            </dt>
                            <dd className="min-w-0 break-words">{customer.address}</dd>
                          </div>
                        )}
                        {customer.notes && (
                          <div className="flex gap-1.5">
                            <dt className="shrink-0 font-medium text-foreground/70">
                              {t('customers.table.columns.notes')}:
                            </dt>
                            <dd className="min-w-0 break-words">{customer.notes}</dd>
                          </div>
                        )}
                      </dl>
                    )}
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </div>

      {filteredCustomers.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p
            role="status"
            aria-live="polite"
            className="text-xs text-muted-foreground"
          >
            {t('customers.pageInfo', {
              page: pagination.pageIndex + 1,
              totalPages: pageCount,
              total: filteredCustomers.length,
            })}
          </p>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={!table.getCanPreviousPage()}
              onClick={() => table.previousPage()}
            >
              {tTable('previous')}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={!table.getCanNextPage()}
              onClick={() => table.nextPage()}
            >
              {tTable('next')}
            </Button>
          </div>
        </div>
      )}

      <CustomerFormDialog
        key={editingCustomer?.id ?? 'create'}
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        customer={editingCustomer}
        onSuccess={() => router.refresh()}
        onOpenExisting={(customer) => {
          setEditingCustomer(customer);
          setDialogOpen(true);
        }}
      />
      <CustomerMergeDialog
        open={mergeOpen}
        onOpenChange={setMergeOpen}
        loser={mergingCustomer}
        onSuccess={() => router.refresh()}
      />
    </div>
  );
}
