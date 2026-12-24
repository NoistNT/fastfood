import { cva, type VariantProps } from 'class-variance-authority';

export const badgeVariants = cva(
  'inline-flex h-6 items-center justify-center rounded-sm border px-2 py-0.5 font-sans text-xs font-medium w-fit whitespace-nowrap shrink-0 [&>svg]:size-3 gap-1 [&>svg]:pointer-events-none focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px] aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive transition-[color,box-shadow] overflow-hidden',
  {
    variants: {
      variant: {
        default:
          'border-primary/40 bg-primary/10 text-link [a&]:hover:bg-primary/20 dark:border-primary/35 dark:bg-primary/15',
        secondary: 'border-border/60 bg-muted/40 text-muted-foreground [a&]:hover:bg-muted/60',
        outline: 'text-foreground [a&]:hover:bg-accent [a&]:hover:text-accent-foreground',
        stone: 'border-stone/40 bg-stone/15 text-foreground [a&]:hover:bg-stone/20',
        destructive:
          'border-destructive/40 bg-destructive/10 text-destructive [a&]:hover:bg-destructive/20 dark:border-destructive/35 dark:bg-destructive/15',
        success:
          'border-success/40 bg-success/10 text-success [a&]:hover:bg-success/20 dark:border-success/35 dark:bg-success/15',
        warning:
          'border-warning/40 bg-warning/10 text-warning [a&]:hover:bg-warning/20 dark:border-warning/35 dark:bg-warning/15',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  }
);

export type BadgeVariants = VariantProps<typeof badgeVariants>;
