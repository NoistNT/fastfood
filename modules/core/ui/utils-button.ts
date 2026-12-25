import type * as React from 'react';

import { cva, type VariantProps } from 'class-variance-authority';

import { focusRingClass } from '@/modules/core/ui/utils-focus';

export const buttonVariants = cva(
  `inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-sm text-sm font-medium transition-colors duration-200 ${focusRingClass} disabled:pointer-events-none disabled:cursor-not-allowed [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0 hover:cursor-pointer`,
  {
    variants: {
      variant: {
        'default':
          'bg-primary text-primary-foreground hover:bg-primary/90 active:bg-primary/85 disabled:bg-disabled disabled:text-disabled-foreground',
        'destructive':
          'bg-destructive text-destructive-foreground hover:bg-destructive/90 active:bg-destructive/85 disabled:bg-disabled disabled:text-disabled-foreground',
        'destructive-soft':
          'border border-destructive/30 bg-destructive/5 text-destructive hover:bg-destructive/10 active:bg-destructive/15 disabled:border-disabled disabled:bg-transparent disabled:text-disabled-foreground dark:border-destructive/40 dark:bg-destructive/10 dark:disabled:border-disabled dark:disabled:bg-transparent',
        'advance-blocker':
          'border border-border bg-transparent font-semibold text-link hover:bg-link/10 active:bg-link/15 disabled:border-disabled disabled:text-disabled-foreground [&_svg]:size-3.5',
        'outline':
          'border border-input bg-card shadow-xs hover:bg-accent hover:text-accent-foreground active:bg-accent disabled:border-disabled disabled:bg-transparent disabled:text-disabled-foreground',
        'secondary':
          'bg-secondary text-secondary-foreground hover:bg-secondary/80 active:bg-secondary/70 disabled:bg-disabled disabled:text-disabled-foreground',
        'ghost':
          'hover:bg-accent hover:text-accent-foreground active:bg-accent disabled:text-disabled-foreground',
        'sheet-item':
          'w-full justify-start hover:bg-accent hover:text-accent-foreground active:bg-accent disabled:text-disabled-foreground',
        'avatar':
          'rounded-full hover:bg-accent hover:text-accent-foreground active:bg-accent disabled:text-disabled-foreground',
        'link':
          'text-link underline-offset-4 hover:underline active:text-link/80 disabled:text-disabled-foreground disabled:no-underline',
      },
      size: {
        'default': 'h-9 px-4 py-2',
        'sm': 'h-8 rounded-sm px-3 text-xs',
        'lg': 'h-10 rounded-sm px-8',
        'icon': 'size-9',
        'icon-sm': 'size-8',
        'icon-compact': 'size-[1.625rem] rounded-sm [&_svg]:size-[0.9375rem]',
        'card-action': 'h-9 gap-1.5 rounded-sm px-3.5 text-sm font-semibold [&_svg]:size-3.5',
        'account': 'h-auto w-full justify-start gap-3 px-2 py-2 text-left',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}
