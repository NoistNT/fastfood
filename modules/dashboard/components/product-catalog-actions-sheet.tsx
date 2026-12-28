'use client';

import { useTranslations } from 'next-intl';
import { Download } from 'lucide-react';

import { Button } from '@/modules/core/ui/button';
import { SheetDescription, SheetHeader, SheetTitle } from '@/modules/core/ui/sheet';
import { ProductBottomSheet } from '@/modules/dashboard/components/product-bottom-sheet';

interface ProductCatalogActionsSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  count: number;
  onExport: () => void;
}

export function ProductCatalogActionsSheet({
  open,
  onOpenChange,
  count,
  onExport,
}: ProductCatalogActionsSheetProps) {
  const t = useTranslations('Features.dashboard.products');
  const tTable = useTranslations('Common.table');

  return (
    <ProductBottomSheet
      open={open}
      onOpenChange={onOpenChange}
    >
      <SheetHeader className="space-y-1 border-b px-4 py-4 pr-12 text-left">
        <SheetTitle>{t('actions.title')}</SheetTitle>
        <SheetDescription>{t('actions.summary', { count })}</SheetDescription>
      </SheetHeader>
      <div className="px-4 py-4">
        <Button
          type="button"
          variant="outline"
          className="w-full"
          disabled={count === 0}
          onClick={() => {
            onExport();
            onOpenChange(false);
          }}
        >
          <Download aria-hidden="true" />
          {tTable('exportCsv')}
        </Button>
      </div>
    </ProductBottomSheet>
  );
}
