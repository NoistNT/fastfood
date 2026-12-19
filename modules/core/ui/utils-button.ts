import type * as React from 'react';

import { cva, type VariantProps } from 'class-variance-authority';

export const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium transition-colors duration-200 focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-solid focus-visible:outline-ring disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0 hover:cursor-pointer',
  {
    variants: {
      variant: {
        'default': 'bg-primary text-primary-foreground hover:bg-primary/90',
        'destructive': 'bg-destructive text-destructive-foreground hover:bg-destructive/90',
        'destructive-soft':
          'border border-destructive/30 bg-destructive/5 text-destructive hover:bg-destructive/10 dark:border-destructive/40 dark:bg-destructive/10',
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
        'sm': 'h-8 rounded-md px-3 text-xs',
        'lg': 'h-10 rounded-md px-8',
        'icon': 'size-9',
        'icon-sm': 'size-8',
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
