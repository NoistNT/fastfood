'use client';

import type { CustomerRecord, CustomerRow } from '@/modules/customers/types';

import { useCallback, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Plus, SearchX, Users } from 'lucide-react';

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
import { CustomerActionsCell } from '@/modules/dashboard/components/customer-actions-cell';
import { CustomerFormDialog } from '@/modules/dashboard/components/customer-form-dialog';
import { CustomerMergeDialog } from '@/modules/dashboard/components/customer-merge-dialog';
import { createColumns } from '@/modules/dashboard/components/customers-columns';
import { normalizePhoneNumber } from '@/lib/phone';

interface CustomersDashboardProps {
  initialCustomers: CustomerRow[];
}

function toCustomerRecord(customer: CustomerRow): CustomerRecord {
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
  const [editingCustomer, setEditingCustomer] = useState<CustomerRecord | null>(null);
  const [mergeOpen, setMergeOpen] = useState(false);
  const [mergingCustomer, setMergingCustomer] = useState<CustomerRecord | null>(null);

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
    exportDirectoryCSV({
      rows: filteredCustomers,
      filename: 'customers.csv',
      columns: [
        { header: t('customers.table.columns.name'), value: (customer) => customer.name },
        { header: t('customers.table.columns.phone'), value: (customer) => customer.phoneNumber },
        { header: t('customers.table.columns.address'), value: (customer) => customer.address },
        { header: t('customers.table.columns.notes'), value: (customer) => customer.notes },
      ],
    });
  };

  const handleNewCustomer = () => {
    setEditingCustomer(null);
    setDialogOpen(true);
  };

  const handleEditCustomer = useCallback((customer: CustomerRow) => {
    setEditingCustomer(toCustomerRecord(customer));
    setDialogOpen(true);
  }, []);

  const handleMergeCustomer = useCallback((customer: CustomerRow) => {
    setMergingCustomer(toCustomerRecord(customer));
    setMergeOpen(true);
  }, []);

  const handleMergeFromForm = useCallback((customer: CustomerRecord) => {
    setDialogOpen(false);
    setMergingCustomer(customer);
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

  const newCustomerButton = (
    <Button
      type="button"
      size="sm"
      variant="outline"
      onClick={handleNewCustomer}
    >
      <Plus
        className="size-4"
        aria-hidden="true"
      />
      {t('customers.newPerson')}
    </Button>
  );

  return (
    <div className="space-y-6">
      <DirectoryPageHeader
        title={t('customers.title')}
        description={t('customers.description')}
      />

      <DirectoryTableToolbar
        table={table}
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
              className="size-4"
              aria-hidden="true"
            />
            {t('customers.newPerson')}
          </Button>
        }
      />

      {filteredCustomers.length === 0 ? (
        search.trim() ? (
          <DirectoryTableEmptyState
            variant="dashed"
            icon={
              <SearchX
                className="size-8 text-muted-foreground"
                aria-hidden="true"
              />
            }
            message={t('customers.noResults')}
            action={
              <div className="flex flex-wrap items-center justify-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={clearSearch}
                >
                  {t('customers.search.clear')}
                </Button>
                {newCustomerButton}
              </div>
            }
          />
        ) : (
          <DirectoryTableEmptyState
            variant="dashed"
            icon={
              <Users
                className="size-8 text-muted-foreground"
                aria-hidden="true"
              />
            }
            message={t('customers.empty')}
            action={newCustomerButton}
          />
        )
      ) : (
        <>
          <DirectoryTableCard>
            <div className="hidden xl:block">
              <DirectoryTableGrid
                table={table}
                label={t('customers.title')}
              />
            </div>

            <ul className="divide-y xl:hidden">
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
                          className="block truncate font-medium text-foreground underline-offset-4 hover:underline"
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
          </DirectoryTableCard>

          <DirectoryTablePagination
            table={table}
            pageInfo={t('customers.pageInfo', {
              page: table.page,
              totalPages: table.totalPages,
              total: table.totalRows,
            })}
          />
        </>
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
        onMerge={handleMergeFromForm}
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
