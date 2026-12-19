'use client';

import type { ReactNode } from 'react';
import type { DialogActionResult } from '@/modules/core/hooks/use-dialog-action';
import type { ButtonProps } from '@/modules/core/ui/utils-button';

import { Loader2 } from 'lucide-react';

import { useDialogAction } from '@/modules/core/hooks/use-dialog-action';
import { Button } from '@/modules/core/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/modules/core/ui/dialog';

interface ConfirmationDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: ReactNode;
  onConfirm: () => DialogActionResult | Promise<DialogActionResult>;
  cancelText: string;
  confirmText: string;
  confirmVariant?: ButtonProps['variant'];
}

export function ConfirmationDialog({
  open,
  onOpenChange,
  title,
  description,
  onConfirm,
  cancelText,
  confirmText,
  confirmVariant = 'destructive',
}: ConfirmationDialogProps) {
  const { isPending, run, handleOpenChange } = useDialogAction(onOpenChange);

  const handleConfirm = () => {
    void run(onConfirm);
  };

  return (
    <Dialog
      open={open}
      onOpenChange={handleOpenChange}
    >
      <DialogContent busy={isPending}>
        <DialogHeader>
          <DialogTitle className="mb-2">{title}</DialogTitle>
          <DialogDescription className="my-2">{description}</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button
            className="w-full"
            variant="outline"
            onClick={() => handleOpenChange(false)}
            disabled={isPending}
            size="sm"
          >
            {cancelText}
          </Button>
          <Button
            className="w-full"
            variant={confirmVariant}
            onClick={handleConfirm}
            disabled={isPending}
            aria-busy={isPending || undefined}
            size="sm"
          >
            {isPending ? (
              <span>
                <Loader2
                  className="mr-2 size-4 animate-spin"
                  aria-hidden="true"
                />
                <span className="sr-only">{confirmText}</span>
              </span>
            ) : (
              confirmText
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
