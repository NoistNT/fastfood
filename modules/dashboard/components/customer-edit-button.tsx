'use client';

import type { DirectoryCustomer } from '@/modules/customers/types';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Pencil } from 'lucide-react';

import { Button } from '@/modules/core/ui/button';
import { CustomerFormDialog } from '@/modules/dashboard/components/customer-form-dialog';

interface CustomerEditButtonProps {
  customer: DirectoryCustomer;
}

export function CustomerEditButton({ customer }: CustomerEditButtonProps) {
  const t = useTranslations('CustomerDetail');
  const router = useRouter();
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() => setOpen(true)}
      >
        <Pencil aria-hidden="true" />
        {t('edit')}
      </Button>
      <CustomerFormDialog
        open={open}
        onOpenChange={setOpen}
        customer={customer}
        onSuccess={() => router.refresh()}
      />
    </>
  );
}
