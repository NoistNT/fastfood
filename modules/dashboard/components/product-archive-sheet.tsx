'use client';

import type { ProductCatalogItem } from '@/modules/products/types';

import { useLocale, useTranslations } from 'next-intl';
import { Loader2 } from 'lucide-react';

import { Button } from '@/modules/core/ui/button';
import { SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/modules/core/ui/sheet';
import { Sheet } from '@/modules/core/ui/utils-sheet';
import { useDialogAction } from '@/modules/core/hooks/use-dialog-action';
import { formatProductPrice } from '@/modules/dashboard/components/products-columns';

interface ProductArchiveSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  product?: ProductCatalogItem;
  onConfirm: (product: ProductCatalogItem) => Promise<boolean>;
}

export function ProductArchiveSheet({
  open,
  onOpenChange,
  product,
  onConfirm,
}: ProductArchiveSheetProps) {
  const t = useTranslations('Features.dashboard.products');
  const locale = useLocale();
  const { isPending, run, handleOpenChange } = useDialogAction(onOpenChange);

  const handleConfirm = () => {
    if (!product) return;
    void run(() => onConfirm(product));
  };

  return (
    <Sheet
      open={open}
      onOpenChange={handleOpenChange}
    >
      <SheetContent
        side="bottom"
        busy={isPending}
        className="gap-0 rounded-t-xl p-0 data-[state=closed]:duration-300 data-[state=open]:duration-300"
      >
        <SheetHeader className="space-y-1 border-b px-4 py-4 pr-12 text-left">
          <SheetTitle>{t('archive.title')}</SheetTitle>
          <SheetDescription>{t('archive.description')}</SheetDescription>
        </SheetHeader>

        {product && (
          <div className="px-4 py-4">
            <div className="flex items-center justify-between gap-3 rounded-md border bg-muted/40 p-3">
              <span className="min-w-0 text-sm font-semibold break-words">{product.name}</span>
              <span className="shrink-0 rounded-sm border bg-card px-2 py-1 font-mono text-xs leading-none font-semibold">
                {formatProductPrice(product, locale)}
              </span>
            </div>
          </div>
        )}

        <div className="grid grid-cols-2 gap-2 border-t px-4 py-3">
          <Button
            type="button"
            variant="outline"
            onClick={() => handleOpenChange(false)}
            disabled={isPending}
          >
            {t('archive.cancel')}
          </Button>
          <Button
            type="button"
            variant="destructive"
            onClick={handleConfirm}
            disabled={isPending}
            aria-busy={isPending || undefined}
          >
            {isPending && (
              <Loader2
                className="size-4 animate-spin"
                aria-hidden="true"
              />
            )}
            {t('archive.confirm')}
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
