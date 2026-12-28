'use client';

import { useTranslations } from 'next-intl';
import { Download } from 'lucide-react';

import { Button } from '@/modules/core/ui/button';
import { SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/modules/core/ui/sheet';
import { Sheet } from '@/modules/core/ui/utils-sheet';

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
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
    >
      <SheetContent
        side="bottom"
        className="gap-0 rounded-t-xl p-0 data-[state=closed]:duration-300 data-[state=open]:duration-300"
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
      </SheetContent>
    </Sheet>
  );
}
