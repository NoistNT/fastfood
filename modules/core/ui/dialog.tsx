'use client';

import * as React from 'react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { useTranslations } from 'next-intl';
import { XIcon } from 'lucide-react';

import { cn } from '@/lib/utils';
import { FocusCapture, useFocusRestoration } from '@/modules/core/hooks/use-focus-restoration';
import { focusRingClass } from '@/modules/core/ui/utils-focus';

export function Dialog({ ...props }: React.ComponentProps<typeof DialogPrimitive.Root>) {
  return (
    <DialogPrimitive.Root
      data-slot="dialog"
      {...props}
    />
  );
}

export function DialogTrigger({ ...props }: React.ComponentProps<typeof DialogPrimitive.Trigger>) {
  return (
    <DialogPrimitive.Trigger
      data-slot="dialog-trigger"
      {...props}
    />
  );
}

export function DialogPortal({ ...props }: React.ComponentProps<typeof DialogPrimitive.Portal>) {
  return (
    <DialogPrimitive.Portal
      data-slot="dialog-portal"
      {...props}
    />
  );
}

export function DialogClose({ ...props }: React.ComponentProps<typeof DialogPrimitive.Close>) {
  return (
    <DialogPrimitive.Close
      data-slot="dialog-close"
      {...props}
    />
  );
}

export function DialogOverlay({
  className,
  disableMotion = false,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Overlay> & { disableMotion?: boolean }) {
  return (
    <DialogPrimitive.Overlay
      data-slot="dialog-overlay"
      className={cn(
        !disableMotion &&
          'data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0',
        'fixed inset-0 z-50 bg-black/50',
        className
      )}
      {...props}
    />
  );
}

export interface DialogContentProps extends React.ComponentProps<typeof DialogPrimitive.Content> {
  /**
   * Busy/pending dialog state: disables the close control, blocks Escape and
   * outside-pointer dismissal at the primitive, and announces aria-busy.
   * Focus containment/focus-loss recovery applies to every open dialog; busy
   * callers (ConfirmationDialog today, form dialogs via `isSaving`) also lock
   * dismissal paths and disable the close control.
   */
  busy?: boolean;
  /** Omit entrance/exit animation utilities (for surfaces that appear without motion). */
  disableMotion?: boolean;
}

export const DialogContent = React.forwardRef<
  React.ComponentRef<typeof DialogPrimitive.Content>,
  DialogContentProps
>(
  (
    {
      className,
      disableMotion = false,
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
      <DialogPortal data-slot="dialog-portal">
        <DialogOverlay disableMotion={disableMotion} />
        <DialogPrimitive.Content
          ref={setContentRef}
          data-slot="dialog-content"
          aria-busy={busy || undefined}
          className={cn(
            'bg-card fixed top-[50%] left-[50%] z-50 grid w-full max-w-[calc(100%-2rem)] translate-x-[-50%] translate-y-[-50%] gap-4 rounded-lg border p-6 shadow-lg sm:max-w-lg',
            !disableMotion &&
              'data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 duration-200',
            className
          )}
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
          {children}
          <DialogPrimitive.Close
            data-slot="dialog-close"
            disabled={busy}
            className={cn(
              'absolute top-3 right-3 inline-flex size-8 items-center justify-center rounded-sm text-muted-foreground transition-colors hover:bg-accent hover:text-foreground data-[state=open]:bg-accent data-[state=open]:text-muted-foreground disabled:pointer-events-none disabled:text-disabled-foreground',
              focusRingClass
            )}
          >
            <XIcon
              className="size-4"
              aria-hidden="true"
            />
            <span className="sr-only">{t('close')}</span>
          </DialogPrimitive.Close>
        </DialogPrimitive.Content>
      </DialogPortal>
    );
  }
);
DialogContent.displayName = 'DialogContent';

export function DialogHeader({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="dialog-header"
      className={cn('flex flex-col gap-2 text-center sm:text-left', className)}
      {...props}
    />
  );
}

export function DialogFooter({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="dialog-footer"
      className={cn('flex flex-col-reverse gap-2 sm:flex-row sm:justify-end', className)}
      {...props}
    />
  );
}

export function DialogTitle({
  className,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Title>) {
  return (
    <DialogPrimitive.Title
      data-slot="dialog-title"
      className={cn('text-xl leading-tight font-bold tracking-tight', className)}
      {...props}
    />
  );
}

export function DialogDescription({
  className,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Description>) {
  return (
    <DialogPrimitive.Description
      data-slot="dialog-description"
      className={cn('text-muted-foreground text-sm', className)}
      {...props}
    />
  );
}
