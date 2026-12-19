'use client';

import { useTranslations } from 'next-intl';

import { Popover, PopoverContent, PopoverTrigger } from '@/modules/core/ui/popover';

const LONG_DESCRIPTION_THRESHOLD = 40;

interface ProductDescriptionProps {
  description: string | null | undefined;
  /** Mobile card rows allow two lines instead of a single-line table truncation. */
  multiline?: boolean;
}

export function ProductDescription({ description, multiline = false }: ProductDescriptionProps) {
  const t = useTranslations('Features.dashboard.products');
  const value = description?.trim() ?? '';

  if (!value) {
    return <span className="text-sm text-muted-foreground">—</span>;
  }

  if (value.length <= LONG_DESCRIPTION_THRESHOLD) {
    return <span className="text-sm text-muted-foreground">{value}</span>;
  }

  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={`${value} — ${t('viewDescription')}`}
          title={value}
          className={
            multiline
              ? 'line-clamp-2 max-w-full text-left text-sm text-muted-foreground underline-offset-2 hover:text-foreground hover:underline'
              : 'block max-w-xs truncate text-left text-sm text-muted-foreground underline-offset-2 hover:text-foreground hover:underline'
          }
        >
          {value}
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        className="max-h-64 overflow-y-auto"
      >
        <p className="mb-1 text-xs font-medium text-muted-foreground">{t('form.description')}</p>
        <p className="whitespace-pre-wrap text-sm">{value}</p>
      </PopoverContent>
    </Popover>
  );
}
