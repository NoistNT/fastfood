'use client';

import * as React from 'react';
import * as ToastPrimitives from '@radix-ui/react-toast';
import { type VariantProps } from 'class-variance-authority';
import { useTranslations } from 'next-intl';
import { X } from 'lucide-react';

import { cn } from '@/lib/utils';
import { focusRingClass } from '@/modules/core/ui/utils-focus';
import { toastVariants } from '@/modules/core/ui/utils-toast';

export function ToastProvider({
  label,
  ...props
}: React.ComponentProps<typeof ToastPrimitives.Provider>) {
  const t = useTranslations('Components.toast');
  return (
    <ToastPrimitives.Provider
      label={label ?? t('provider')}
      {...props}
    />
  );
}

export const ToastViewport = React.forwardRef<
  React.ComponentRef<typeof ToastPrimitives.Viewport>,
  React.ComponentPropsWithoutRef<typeof ToastPrimitives.Viewport>
>(({ className, label, ...props }, ref) => {
  const t = useTranslations('Components.toast');
  return (
    <ToastPrimitives.Viewport
      ref={ref}
      label={label ?? t('viewport')}
      className={cn(
        'fixed top-0 z-100 flex max-h-screen w-full flex-col-reverse p-4 sm:bottom-0 sm:right-0 sm:top-auto sm:flex-col md:max-w-[420px]',
        className
      )}
      {...props}
    />
  );
});
ToastViewport.displayName = 'ToastViewport';

export const Toast = React.forwardRef<
  React.ComponentRef<typeof ToastPrimitives.Root>,
  React.ComponentPropsWithoutRef<typeof ToastPrimitives.Root> & VariantProps<typeof toastVariants>
>(({ className, variant, role, type, ...props }, ref) => {
  const isDestructive = variant === 'destructive';
  return (
    <ToastPrimitives.Root
      ref={ref}
      data-slot="toast"
      type={type ?? (isDestructive ? 'foreground' : 'background')}
      role={role ?? 'status'}
      aria-live={isDestructive ? 'assertive' : 'polite'}
      aria-atomic="true"
      className={cn(toastVariants({ variant }), className)}
      {...props}
    />
  );
});
Toast.displayName = 'Toast';

export const ToastAction = React.forwardRef<
  React.ComponentRef<typeof ToastPrimitives.Action>,
  React.ComponentPropsWithoutRef<typeof ToastPrimitives.Action>
>(({ className, ...props }, ref) => (
  <ToastPrimitives.Action
    ref={ref}
    data-slot="button"
    className={cn(
      `inline-flex h-8 shrink-0 items-center justify-center rounded-sm border bg-transparent px-3 text-sm font-medium transition-colors hover:bg-secondary ${focusRingClass} disabled:pointer-events-none disabled:text-disabled-foreground group-[.destructive]:border-muted/40 hover:group-[.destructive]:border-destructive/30 hover:group-[.destructive]:bg-destructive hover:group-[.destructive]:text-destructive-foreground focus-visible:group-[.destructive]:outline-ring`,
      className
    )}
    {...props}
  />
));
ToastAction.displayName = 'ToastAction';

export const ToastClose = React.forwardRef<
  React.ComponentRef<typeof ToastPrimitives.Close>,
  React.ComponentPropsWithoutRef<typeof ToastPrimitives.Close>
>(({ className, ...props }, ref) => {
  const t = useTranslations('Components.toast');
  return (
    <ToastPrimitives.Close
      ref={ref}
      data-slot="toast-close"
      toast-close=""
      aria-label={t('close')}
      className={cn(
        `absolute right-1 top-1 rounded-sm p-1 text-muted-foreground opacity-0 transition-opacity hover:text-foreground focus-visible:opacity-100 ${focusRingClass} group-hover:opacity-100 group-[.destructive]:text-destructive-foreground focus-visible:group-[.destructive]:outline-ring`,
        className
      )}
      {...props}
    >
      <X
        className="h-4 w-4"
        aria-hidden="true"
      />
    </ToastPrimitives.Close>
  );
});
ToastClose.displayName = 'ToastClose';

export const ToastTitle = React.forwardRef<
  React.ComponentRef<typeof ToastPrimitives.Title>,
  React.ComponentPropsWithoutRef<typeof ToastPrimitives.Title>
>(({ className, ...props }, ref) => (
  <ToastPrimitives.Title
    ref={ref}
    className={cn('text-sm font-semibold [&+div]:text-xs', className)}
    {...props}
  />
));
ToastTitle.displayName = 'ToastTitle';

export const ToastDescription = React.forwardRef<
  React.ComponentRef<typeof ToastPrimitives.Description>,
  React.ComponentPropsWithoutRef<typeof ToastPrimitives.Description>
>(({ className, ...props }, ref) => (
  <ToastPrimitives.Description
    ref={ref}
    className={cn(
      'text-muted-foreground text-sm group-[.destructive]:text-destructive-foreground',
      className
    )}
    {...props}
  />
));
ToastDescription.displayName = 'ToastDescription';

export type ToastProps = React.ComponentPropsWithoutRef<typeof Toast>;
export type ToastActionElement = React.ReactElement<typeof ToastAction>;
