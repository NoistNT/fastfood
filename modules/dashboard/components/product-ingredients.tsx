'use client';

import { useTranslations } from 'next-intl';

import { Popover, PopoverContent, PopoverTrigger } from '@/modules/core/ui/popover';

const chipClass = 'inline-flex items-center rounded-full bg-secondary px-2 py-1 text-xs';

export function ProductIngredients({ ingredients }: { ingredients: string[] }) {
  const t = useTranslations('Features.dashboard.products');

  if (ingredients.length === 0) {
    return <span className="text-sm text-muted-foreground">—</span>;
  }

  return (
    <div className="flex flex-wrap items-center gap-1">
      {ingredients.slice(0, 2).map((ingredient) => (
        <span
          key={ingredient}
          className={chipClass}
        >
          {ingredient}
        </span>
      ))}
      {ingredients.length > 2 && (
        <Popover>
          <PopoverTrigger asChild>
            <button
              type="button"
              aria-label={t('ingredientsOverflow', { count: ingredients.length - 2 })}
              className={chipClass}
            >
              +{ingredients.length - 2}
            </button>
          </PopoverTrigger>
          <PopoverContent
            align="start"
            className="max-h-64 w-64 overflow-y-auto"
          >
            <p className="mb-2 text-xs font-medium text-muted-foreground">
              {t('form.ingredients')}
            </p>
            <ul className="flex flex-wrap gap-1.5">
              {ingredients.map((ingredient) => (
                <li
                  key={ingredient}
                  className={chipClass}
                >
                  {ingredient}
                </li>
              ))}
            </ul>
          </PopoverContent>
        </Popover>
      )}
    </div>
  );
}
