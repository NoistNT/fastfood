'use client';

import type { VariantProps } from 'class-variance-authority';

import * as React from 'react';
import { useTranslations } from 'next-intl';
import { X } from 'lucide-react';
import * as SheetPrimitive from '@radix-ui/react-dialog';

import { cn } from '@/lib/utils';
import { FocusCapture, useFocusRestoration } from '@/modules/core/hooks/use-focus-restoration';
import { focusRingClass } from '@/modules/core/ui/utils-focus';
import { SheetPortal, sheetVariants } from '@/modules/core/ui/utils-sheet';

export const SheetOverlay = React.forwardRef<
  React.ComponentRef<typeof SheetPrimitive.Overlay>,
  React.ComponentPropsWithoutRef<typeof SheetPrimitive.Overlay>
>(({ className, ...props }, ref) => (
  <SheetPrimitive.Overlay
    ref={ref}
    data-slot="sheet-overlay"
    className={cn(
      'fixed inset-0 z-50 bg-black/50 ' +
        'data-[state=open]:animate-in data-[state=closed]:animate-out ' +
        'data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0',
      className
    )}
    {...props}
  />
));
SheetOverlay.displayName = 'SheetOverlay';

interface SheetContentProps
  extends
    React.ComponentPropsWithoutRef<typeof SheetPrimitive.Content>,
    VariantProps<typeof sheetVariants> {
  /** Busy/pending state: disables close, blocks dismissal paths, and announces aria-busy. */
  busy?: boolean;
}

export const SheetContent = React.forwardRef<
  React.ComponentRef<typeof SheetPrimitive.Content>,
  SheetContentProps
>(
  (
    {
      side = 'right',
      className,
      children,
      busy = false,
      onCloseAutoFocus,
      onBlur,
      onEscapeKeyDown,
      onPointerDownOutside,
      onFocusOutside,
      ...props
    },
    forwardedRef
  ) => {
    const t = useTranslations('Components.common');
    const { captureOpener, handleCloseAutoFocus, handleFocusLoss } = useFocusRestoration();
    const contentRef = React.useRef<HTMLDivElement | null>(null);

    const setContentRef = React.useCallback(
      (node: HTMLDivElement | null) => {
        contentRef.current = node;
        if (typeof forwardedRef === 'function') forwardedRef(node);
        else if (forwardedRef) forwardedRef.current = node;
      },
      [forwardedRef]
    );

    React.useEffect(() => {
      if (!busy) return;
      const content = contentRef.current;
      if (!content) return;
      const active = document.activeElement;
      if (
        !(active instanceof HTMLElement) ||
        !content.contains(active) ||
        active.matches(':disabled')
      ) {
        content.focus({ preventScroll: true });
      }
    }, [busy]);

    return (
      <SheetPortal>
        <SheetOverlay />
        <SheetPrimitive.Content
          ref={setContentRef}
          data-slot="sheet-content"
          aria-busy={busy || undefined}
          className={cn(sheetVariants({ side }), className)}
          onCloseAutoFocus={(event) => {
            onCloseAutoFocus?.(event);
            if (!event.defaultPrevented) handleCloseAutoFocus(event);
          }}
          onBlur={(event) => {
            onBlur?.(event);
            handleFocusLoss(event);
          }}
          onEscapeKeyDown={(event) => {
            onEscapeKeyDown?.(event);
            if (busy) event.preventDefault();
          }}
          onPointerDownOutside={(event) => {
            onPointerDownOutside?.(event);
            if (busy) event.preventDefault();
          }}
          onFocusOutside={(event) => {
            onFocusOutside?.(event);
            if (busy) event.preventDefault();
          }}
          {...props}
        >
          <FocusCapture onCapture={captureOpener} />
          <SheetPrimitive.Close
            disabled={busy}
            data-slot="sheet-close"
            className={cn(
              'absolute top-3 right-3 inline-flex size-8 items-center justify-center rounded-sm text-muted-foreground transition-colors hover:bg-accent hover:text-foreground disabled:pointer-events-none disabled:text-disabled-foreground',
              focusRingClass
            )}
          >
            <X
              className="h-4 w-4"
              aria-hidden="true"
            />
            <span className="sr-only">{t('close')}</span>
          </SheetPrimitive.Close>
          {children}
        </SheetPrimitive.Content>
      </SheetPortal>
    );
  }
);
SheetContent.displayName = 'SheetContent';

export const SheetHeader = ({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) => (
  <div
    className={cn('flex flex-col space-y-2 text-center sm:text-left', className)}
    {...props}
  />
);
SheetHeader.displayName = 'SheetHeader';

export const SheetFooter = ({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) => (
  <div
    className={cn('flex flex-col-reverse gap-2 sm:flex-row sm:justify-end', className)}
    {...props}
  />
);
SheetFooter.displayName = 'SheetFooter';

export const SheetTitle = React.forwardRef<
  React.ComponentRef<typeof SheetPrimitive.Title>,
  React.ComponentPropsWithoutRef<typeof SheetPrimitive.Title>
>(({ className, ...props }, ref) => (
  <SheetPrimitive.Title
    ref={ref}
    className={cn('text-xl leading-tight font-bold tracking-tight text-foreground', className)}
    {...props}
  />
));
SheetTitle.displayName = 'SheetTitle';

export const SheetDescription = React.forwardRef<
  React.ComponentRef<typeof SheetPrimitive.Description>,
  React.ComponentPropsWithoutRef<typeof SheetPrimitive.Description>
>(({ className, ...props }, ref) => (
  <SheetPrimitive.Description
    ref={ref}
    className={cn('text-sm text-muted-foreground', className)}
    {...props}
  />
));
SheetDescription.displayName = 'SheetDescription';
