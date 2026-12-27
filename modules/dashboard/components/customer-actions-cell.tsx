'use client';

import type { CustomerRow } from '@/modules/customers/types';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { GitMerge, Pencil, Trash2 } from 'lucide-react';

import { ConfirmationDialog } from '@/modules/core/ui/confirmation-dialog';
import { formatCustomerName } from '@/modules/customers/name';
import { DirectoryRowActions } from '@/modules/core/components/data-table-row-actions';
import { mutateJson } from '@/modules/core/lib/api-client';
import { toast } from '@/modules/core/hooks/use-toast';

interface CustomerActionsCellProps {
  customer: CustomerRow;
  onEdit?: (customer: CustomerRow) => void;
  onMerge?: (customer: CustomerRow) => void;
}

export function CustomerActionsCell({ customer, onEdit, onMerge }: CustomerActionsCellProps) {
  const router = useRouter();
  const t = useTranslations('Features.dashboard.customers');
  const common = useTranslations('Common');
  const tToast = useTranslations('Features.dashboard.customers.toast');
  const [confirmOpen, setConfirmOpen] = useState(false);

  const handleDelete = async (): Promise<boolean> => {
    try {
      await mutateJson(`/api/customers/${customer.id}/delete`, {
        fallbackErrorMessage: t('deleteFailed'),
      });

      toast({ title: tToast('deleted') });
      router.refresh();
      return true;
    } catch (error) {
      toast({
        title: t('deleteFailed'),
        description: error instanceof Error ? error.message : undefined,
        variant: 'destructive',
      });
      return false;
    }
  };

  const actions = [
    ...(onEdit
      ? [
          {
            id: 'edit',
            label: common('actions.edit'),
            icon: (
              <Pencil
                className="size-4"
                aria-hidden="true"
              />
            ),
            onSelect: () => onEdit(customer),
          },
        ]
      : []),
    ...(onMerge
      ? [
          {
            id: 'merge',
            label: t('merge.action'),
            icon: (
              <GitMerge
                className="size-4"
                aria-hidden="true"
              />
            ),
            onSelect: () => onMerge(customer),
          },
        ]
      : []),
    {
      id: 'delete',
      label: common('actions.delete'),
      icon: (
        <Trash2
          className="size-4"
          aria-hidden="true"
        />
      ),
      onSelect: () => setConfirmOpen(true),
      destructive: true,
    },
  ];

  return (
    <>
      <DirectoryRowActions
        label={t('actionsMenu', { name: formatCustomerName(customer.name) })}
        actions={actions}
      />

      <ConfirmationDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title={t('delete.title')}
        description={t('delete.description', { name: formatCustomerName(customer.name) })}
        confirmText={t('delete.confirm')}
        cancelText={t('delete.cancel')}
        onConfirm={handleDelete}
      />
    </>
  );
}
