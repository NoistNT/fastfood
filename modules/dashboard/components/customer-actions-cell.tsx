'use client';

import type { CustomerRow } from '@/modules/customers/types';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { MoreHorizontal, Pencil, Trash2 } from 'lucide-react';

import { Button } from '@/modules/core/ui/button';
import { ConfirmationDialog } from '@/modules/core/ui/confirmation-dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/modules/core/ui/dropdown-menu';
import { useCSRFToken } from '@/modules/core/hooks/use-csrf-token';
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
  const { getToken } = useCSRFToken();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const handleDelete = async () => {
    setIsDeleting(true);
    try {
      const csrfToken = await getToken();
      const response = await fetch(`/api/customers/${customer.id}/delete`, {
        method: 'POST',
        headers: {
          ...(csrfToken ? { 'x-csrf-token': csrfToken } : {}),
        },
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error?.message ?? t('deleteFailed'));
      }

      toast({ title: tToast('deleted') });
      setConfirmOpen(false);
      router.refresh();
    } catch (error) {
      toast({
        title: t('deleteFailed'),
        description: error instanceof Error ? error.message : undefined,
        variant: 'destructive',
      });
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={t('actionsMenu', { name: customer.name })}
          >
            <MoreHorizontal
              className="size-4"
              aria-hidden="true"
            />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {onEdit && (
            <DropdownMenuItem onSelect={() => onEdit(customer)}>
              <Pencil
                className="size-4"
                aria-hidden="true"
              />
              {common('actions.edit')}
            </DropdownMenuItem>
          )}
          {onMerge && (
            <DropdownMenuItem onSelect={() => onMerge(customer)}>
              {t('merge.action')}
            </DropdownMenuItem>
          )}
          <DropdownMenuItem
            className="text-destructive focus:text-destructive"
            onSelect={() => setConfirmOpen(true)}
          >
            <Trash2
              className="size-4"
              aria-hidden="true"
            />
            {common('actions.delete')}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <ConfirmationDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title={t('delete.title')}
        description={t('delete.description', { name: customer.name })}
        confirmText={t('delete.confirm')}
        cancelText={t('delete.cancel')}
        onConfirm={() => void handleDelete()}
        isLoading={isDeleting}
      />
    </>
  );
}
