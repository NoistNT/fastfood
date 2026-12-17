'use client';

import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { Button } from '@/modules/core/ui/button';
import { Input } from '@/modules/core/ui/input';
import { DataTable } from '@/modules/core/components/data-table';
import { createColumns, type CustomerRow } from '@/modules/dashboard/components/customers-columns';
import {
  CustomerFormDialog,
  type DirectoryCustomer,
} from '@/modules/dashboard/components/customer-form-dialog';
import { CustomerMergeDialog } from '@/modules/dashboard/components/customer-merge-dialog';
import { exportToCSV } from '@/lib/utils';

interface CustomersDashboardProps {
  initialCustomers: CustomerRow[];
  initialSearch?: string;
}

export function CustomersDashboard({ initialCustomers, initialSearch }: CustomersDashboardProps) {
  const t = useTranslations('Features.dashboard');
  const tCommon = useTranslations('Common');
  const tTable = useTranslations('Common.table');
  const router = useRouter();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<DirectoryCustomer | null>(null);
  const [mergeOpen, setMergeOpen] = useState(false);
  const [mergingCustomer, setMergingCustomer] = useState<DirectoryCustomer | null>(null);

  const handleExportCSV = () => {
    exportToCSV(initialCustomers, 'customers.csv');
  };

  const handleNewCustomer = () => {
    setEditingCustomer(null);
    setDialogOpen(true);
  };

  const handleEditCustomer = (customer: CustomerRow) => {
    setEditingCustomer({
      id: customer.id,
      name: customer.name,
      phoneNumber: customer.phoneNumber,
      address: customer.address,
      notes: customer.notes,
    });
    setDialogOpen(true);
  };

  const handleMergeCustomer = (customer: CustomerRow) => {
    setMergingCustomer({
      id: customer.id,
      name: customer.name,
      phoneNumber: customer.phoneNumber,
      address: customer.address,
      notes: customer.notes,
    });
    setMergeOpen(true);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">{t('customers.title')}</h1>
        <Button onClick={handleNewCustomer}>{t('customers.newPerson')}</Button>
      </div>

      <form
        role="search"
        className="flex items-center gap-2"
      >
        <Input
          name="search"
          placeholder={t('customers.search.placeholder')}
          aria-label={t('customers.search.placeholder')}
          defaultValue={initialSearch ?? ''}
          className="max-w-sm"
        />
        <Button type="submit">{tCommon('ui.search')}</Button>
      </form>

      <div
        className="overflow-hidden rounded-lg border border-border bg-card px-2 py-0"
        suppressHydrationWarning
      >
        <DataTable
          columns={createColumns(t, tTable, handleEditCustomer, handleMergeCustomer)}
          data={initialCustomers}
          onExportCSV={handleExportCSV}
        />
      </div>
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
