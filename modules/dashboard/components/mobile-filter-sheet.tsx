'use client';

import type { ReactNode } from 'react';

import { cn } from '@/lib/utils';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/modules/core/ui/sheet';

interface MobileFilterSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  children: ReactNode;
  className?: string;
}

/** Shared bottom-sheet shell for responsive filter controls on mobile/tablet. */
export function MobileFilterSheet({
  open,
  onOpenChange,
  title,
  children,
  className,
}: MobileFilterSheetProps) {
  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
    >
      <SheetContent
        side="bottom"
        className={cn('max-h-[85dvh] space-y-4 overflow-y-auto', className)}
      >
        <SheetHeader className="text-left">
          <SheetTitle>{title}</SheetTitle>
        </SheetHeader>
        {children}
      </SheetContent>
    </Sheet>
  );
}
