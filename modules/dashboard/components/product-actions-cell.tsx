'use client';

import type { ProductCatalogItem } from '@/modules/products/types';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Archive, Pencil } from 'lucide-react';

import { ConfirmationDialog } from '@/modules/core/ui/confirmation-dialog';
import { DirectoryRowActions } from '@/modules/core/components/data-table-row-actions';
import { useToast } from '@/modules/core/hooks/use-toast';
import { mutateJson } from '@/modules/core/lib/api-client';

interface ProductActionsCellProps {
  product: ProductCatalogItem;
  onEdit: (product: ProductCatalogItem) => void;
  onArchived?: (productId: number) => void;
}

export function ProductActionsCell({ product, onEdit, onArchived }: ProductActionsCellProps) {
  const router = useRouter();
  const { toast } = useToast();
  const common = useTranslations('Common');
  const t = useTranslations('Features.dashboard.products');
  const [confirmOpen, setConfirmOpen] = useState(false);

  const handleArchive = async (): Promise<boolean> => {
    try {
      await mutateJson(`/api/products/${product.id}/delete`, {
        method: 'DELETE',
        fallbackErrorMessage: t('archive.failed'),
      });

      toast({ title: t('archive.success') });
      onArchived?.(product.id);
      router.refresh();
      return true;
    } catch (error) {
      toast({
        title: t('archive.failed'),
        description: error instanceof Error ? error.message : t('archive.failed'),
        variant: 'destructive',
      });
      return false;
    }
  };

  const actions = [
    {
      id: 'edit',
      label: common('actions.edit'),
      icon: (
        <Pencil
          className="size-4"
          aria-hidden="true"
        />
      ),
      onSelect: () => onEdit(product),
    },
    ...(product.available
      ? [
          {
            id: 'archive',
            label: common('actions.archive'),
            icon: (
              <Archive
                className="size-4"
                aria-hidden="true"
              />
            ),
            onSelect: () => setConfirmOpen(true),
            destructive: true,
          },
        ]
      : []),
  ];

  return (
    <>
      <DirectoryRowActions
        label={t('actionsMenu', { name: product.name })}
        actions={actions}
      />

      <ConfirmationDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title={t('archive.title')}
        description={t('archive.description')}
        confirmText={t('archive.confirm')}
        cancelText={t('archive.cancel')}
        onConfirm={handleArchive}
      />
    </>
  );
}
