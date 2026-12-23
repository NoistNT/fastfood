import type * as React from 'react';

import { cva, type VariantProps } from 'class-variance-authority';

import { focusRingClass } from '@/modules/core/ui/utils-focus';

export const buttonVariants = cva(
  `inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-sm text-sm font-medium transition-colors duration-200 ${focusRingClass} disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0 hover:cursor-pointer`,
  {
    variants: {
      variant: {
        'default': 'bg-primary text-primary-foreground hover:bg-primary/90',
        'destructive': 'bg-destructive text-destructive-foreground hover:bg-destructive/90',
        'destructive-soft':
          'border border-destructive/30 bg-destructive/5 text-destructive hover:bg-destructive/10 dark:border-destructive/40 dark:bg-destructive/10',
        'advance-blocker': 'border border-border bg-transparent text-primary hover:bg-primary/10',
        'outline':
          'border border-input bg-background shadow-xs hover:bg-accent hover:text-accent-foreground',
        'secondary': 'bg-secondary text-secondary-foreground hover:bg-secondary/80',
        'ghost': 'hover:bg-accent hover:text-accent-foreground',
        'sheet-item': 'w-full justify-start hover:bg-accent hover:text-accent-foreground',
        'avatar': 'rounded-full hover:bg-accent hover:text-accent-foreground',
        'link': 'text-primary underline-offset-4 hover:underline',
      },
      size: {
        'default': 'h-9 px-4 py-2',
        'sm': 'h-8 rounded-sm px-3 text-xs',
        'lg': 'h-10 rounded-sm px-8',
        'icon': 'size-9',
        'icon-sm': 'size-8',
        'icon-compact': 'size-[1.625rem] rounded-sm [&_svg]:size-[0.9375rem]',
        'card-action': 'h-9 gap-1.5 rounded-sm px-3.5 text-[13px] font-semibold [&_svg]:size-3.5',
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
