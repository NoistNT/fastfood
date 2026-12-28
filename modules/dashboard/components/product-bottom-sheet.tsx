'use client';

import type { ReactNode } from 'react';

import { cn } from '@/lib/utils';
import { SheetContent } from '@/modules/core/ui/sheet';
import { Sheet } from '@/modules/core/ui/utils-sheet';

interface ProductBottomSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  busy?: boolean;
  className?: string;
  children: ReactNode;
}

/** Shared bottom-sheet surface for Products: paper, hairline top, 12px corners, ~340ms slide. */
export function ProductBottomSheet({
  open,
  onOpenChange,
  busy,
  className,
  children,
}: ProductBottomSheetProps) {
  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
    >
      <SheetContent
        side="bottom"
        busy={busy}
        className={cn(
          'flex flex-col gap-0 rounded-t-xl p-0 data-[state=closed]:duration-[340ms] data-[state=open]:duration-[340ms]',
          className
        )}
      >
        {children}
      </SheetContent>
    </Sheet>
  );
}
