import { cva, type VariantProps } from 'class-variance-authority';

export const badgeVariants = cva(
  'inline-flex h-6 shrink-0 items-center justify-center gap-1 overflow-hidden rounded-sm border px-2 py-0.5 font-sans text-xs font-medium whitespace-nowrap w-fit [&>svg]:pointer-events-none [&>svg]:size-3 focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 aria-invalid:border-destructive aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 transition-[color,box-shadow]',
  {
    variants: {
      variant: {
        default:
          'border-primary/40 bg-primary/10 text-link [a&]:hover:bg-primary/20 dark:border-primary/35 dark:bg-primary/15',
        secondary: 'border-border/60 bg-muted/40 text-muted-foreground [a&]:hover:bg-muted/60',
        outline: 'text-foreground [a&]:hover:bg-accent [a&]:hover:text-accent-foreground',
        stone: 'border-stone/40 bg-stone/15 text-foreground [a&]:hover:bg-stone/20',
        pending:
          'border-pending/40 bg-pending/15 text-foreground [a&]:hover:bg-pending/20 dark:border-pending/35 dark:bg-pending/15',
        info: 'border-info/40 bg-info/10 text-foreground [a&]:hover:bg-info/20 dark:border-info/35 dark:bg-info/15',
        completed: 'border-completed/40 bg-transparent text-completed [a&]:hover:bg-completed/10',
        destructive:
          'border-destructive/40 bg-destructive/10 text-destructive [a&]:hover:bg-destructive/20 dark:border-destructive/35 dark:bg-destructive/15',
        success:
          'border-success/40 bg-success/10 text-success [a&]:hover:bg-success/20 dark:border-success/35 dark:bg-success/15',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  }
);

export type BadgeVariants = VariantProps<typeof badgeVariants>;
