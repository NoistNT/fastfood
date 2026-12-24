'use client';

import { useTranslations } from 'next-intl';
import { Loader2 } from 'lucide-react';

import { useDialogAction } from '@/modules/core/hooks/use-dialog-action';
import { Button } from '@/modules/core/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/modules/core/ui/dialog';

interface OrderDetailsDirtyDismissDialogProps {
  open: boolean;
  busy: boolean;
  canSave: boolean;
  onCancel: () => void;
  onDiscard: () => void;
  onSaveAndClose: () => Promise<boolean>;
}

/** Confirms closing order details with unsaved delivery fee or driver edits. */
export function OrderDetailsDirtyDismissDialog({
  open,
  busy,
  canSave,
  onCancel,
  onDiscard,
  onSaveAndClose,
}: OrderDetailsDirtyDismissDialogProps) {
  const t = useTranslations('Features.dashboard.details');
  const { isPending, run, handleOpenChange } = useDialogAction(
    (nextOpen) => {
      if (!nextOpen) onCancel();
    },
    { isBusy: busy }
  );
  const pending = isPending || busy;

  return (
    <Dialog
      open={open}
      onOpenChange={handleOpenChange}
    >
      <DialogContent busy={pending}>
        <DialogHeader>
          <DialogTitle>{t('dirtyDismissTitle')}</DialogTitle>
          <DialogDescription>{t('dirtyDismissDescription')}</DialogDescription>
        </DialogHeader>
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onDiscard}
            disabled={pending}
          >
            {t('discard')}
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={() => void run(onSaveAndClose)}
            disabled={pending || !canSave}
            aria-busy={pending || undefined}
          >
            {pending && (
              <Loader2
                className="animate-spin"
                aria-hidden="true"
              />
            )}
            {t('saveAndClose')}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
