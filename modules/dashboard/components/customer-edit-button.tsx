'use client';

import type { CustomerRecord } from '@/modules/customers/types';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Pencil } from 'lucide-react';

import { Button } from '@/modules/core/ui/button';
import { CustomerFormDialog } from '@/modules/dashboard/components/customer-form-dialog';
import { CustomerMergeDialog } from '@/modules/dashboard/components/customer-merge-dialog';

interface CustomerEditButtonProps {
  customer: CustomerRecord;
}

export function CustomerEditButton({ customer }: CustomerEditButtonProps) {
  const t = useTranslations('CustomerDetail');
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [mergeOpen, setMergeOpen] = useState(false);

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
        onMerge={() => {
          setOpen(false);
          setMergeOpen(true);
        }}
      />
      <CustomerMergeDialog
        open={mergeOpen}
        onOpenChange={setMergeOpen}
        loser={customer}
        onSuccess={(winnerId) => router.push(`/dashboard/customers/${winnerId}`)}
      />
    </>
  );
}
