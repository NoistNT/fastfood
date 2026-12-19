'use client';

import type { ReactNode } from 'react';

import { SheetContent, SheetHeader, SheetTitle } from '@/modules/core/ui/sheet';
import { Sheet } from '@/modules/core/ui/utils-sheet';

interface MobileFilterSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  children: ReactNode;
}

/** Shared bottom-sheet shell for responsive filter controls on mobile/tablet. */
export function MobileFilterSheet({ open, onOpenChange, title, children }: MobileFilterSheetProps) {
  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
    >
      <SheetContent
        side="bottom"
        className="max-h-[85dvh] space-y-4 overflow-y-auto"
      >
        <SheetHeader className="text-left">
          <SheetTitle>{title}</SheetTitle>
        </SheetHeader>
        {children}
      </SheetContent>
    </Sheet>
  );
}
