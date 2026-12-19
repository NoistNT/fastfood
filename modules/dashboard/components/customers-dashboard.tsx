'use client';

import type { CustomerRow } from '@/modules/dashboard/components/customers-columns';
import type { DirectoryCustomer } from '@/modules/dashboard/components/customer-form-dialog';

import { useCallback, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Plus } from 'lucide-react';

import {
  DirectoryTableEmptyState,
  DirectoryTableGrid,
  DirectoryTablePagination,
  DirectoryTableToolbar,
  useDirectoryTable,
} from '@/modules/core/components/data-table';
import { Button } from '@/modules/core/ui/button';
import { CustomerActionsCell } from '@/modules/dashboard/components/customer-actions-cell';
import { CustomerFormDialog } from '@/modules/dashboard/components/customer-form-dialog';
import { CustomerMergeDialog } from '@/modules/dashboard/components/customer-merge-dialog';
import { createColumns } from '@/modules/dashboard/components/customers-columns';
import { normalizePhoneNumber } from '@/lib/phone';
import { exportToCSV } from '@/lib/utils';

interface CustomersDashboardProps {
  initialCustomers: CustomerRow[];
}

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
  };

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
  const table = useDirectoryTable({ columns, data: filteredCustomers });

  const clearSearch = () => {
    setSearch('');
    table.resetPage();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{t('customers.title')}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{t('customers.description')}</p>
      </div>

      <DirectoryTableToolbar
        table={table}
        layout="card"
        search={{
          value: search,
          onChange: handleSearchChange,
          placeholder: t('customers.search.placeholder'),
        }}
        onExportCSV={handleExportCSV}
        actions={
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
        }
      />

      <div className="overflow-hidden rounded-xl border bg-card">
        {filteredCustomers.length === 0 ? (
          <DirectoryTableEmptyState
            message={tTable('noResults')}
            action={
              search.trim() ? (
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
              )
            }
          />
        ) : (
          <>
            <div className="hidden md:block">
              <DirectoryTableGrid table={table} />
            </div>

            <ul className="divide-y md:hidden">
              {table.rows.map((row) => {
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
        <DirectoryTablePagination
          table={table}
          pageInfo={t('customers.pageInfo', {
            page: table.page,
            totalPages: table.totalPages,
            total: table.totalRows,
          })}
        />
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
