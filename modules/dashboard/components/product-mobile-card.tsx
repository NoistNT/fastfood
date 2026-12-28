'use client';

import type { ProductCatalogItem } from '@/modules/products/types';

import { useId } from 'react';
import { useTranslations } from 'next-intl';
import { Archive, ChevronDown, Pencil } from 'lucide-react';

import { cn } from '@/lib/utils';
import { Button } from '@/modules/core/ui/button';
import { CardDescription, CardTitle } from '@/modules/core/ui/card';
import { Switch } from '@/modules/core/ui/switch';
import { formatProductPrice } from '@/modules/dashboard/components/products-columns';

interface ProductMobileCardProps {
  product: ProductCatalogItem;
  locale: string;
  canManage: boolean;
  expanded: boolean;
  pending: boolean;
  onToggleExpanded: (productId: number) => void;
  onEdit: (product: ProductCatalogItem) => void;
  onArchive: (product: ProductCatalogItem) => void;
  onAvailabilityChange: (product: ProductCatalogItem, available: boolean) => void;
}

export function ProductMobileCard({
  product,
  locale,
  canManage,
  expanded,
  pending,
  onToggleExpanded,
  onEdit,
  onArchive,
  onAvailabilityChange,
}: ProductMobileCardProps) {
  const t = useTranslations('Features.dashboard.products');
  const tCommon = useTranslations('Common');
  const titleId = useId();
  const trayId = useId();
  const switchId = useId();
  const available = product.available;
  const description = product.description?.trim() ?? '';
  const statusLabel = tCommon(
    available ? 'status.products.available' : 'status.products.unavailable'
  );

  return (
    <article
      aria-labelledby={titleId}
      className={cn(
        'rounded-md border bg-card transition-colors duration-200',
        available ? 'border-border' : 'border-destructive/50'
      )}
    >
      <div className="space-y-2 p-4">
        <div className="flex items-start justify-between gap-3">
          <CardTitle
            as="h2"
            id={titleId}
            className="min-w-0 leading-tight break-words"
          >
            {product.name}
          </CardTitle>
          <span className="shrink-0 rounded-sm border bg-muted px-2 py-1 font-mono text-xs leading-none font-semibold text-foreground">
            {formatProductPrice(product, locale)}
          </span>
        </div>

        {description && (
          <CardDescription className={cn('whitespace-pre-wrap', !expanded && 'truncate')}>
            {description}
          </CardDescription>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          {canManage ? (
            <label
              htmlFor={switchId}
              className="inline-flex min-h-11 min-w-11 cursor-pointer items-center gap-2"
            >
              <Switch
                id={switchId}
                checked={available}
                disabled={pending}
                aria-label={t('availability.toggleLabel', { name: product.name })}
                onCheckedChange={(checked) => onAvailabilityChange(product, checked)}
                className={cn(
                  'border data-[state=checked]:border-success/60 data-[state=checked]:bg-success/15 data-[state=unchecked]:border-destructive/50 data-[state=unchecked]:bg-destructive/10',
                  '[&_[data-slot=switch-thumb]]:bg-destructive [&_[data-slot=switch-thumb]]:data-[state=checked]:bg-success'
                )}
              />
              <span
                className={cn(
                  'text-xs font-medium',
                  available ? 'text-success' : 'text-destructive'
                )}
              >
                {statusLabel}
              </span>
            </label>
          ) : (
            <span className="inline-flex min-h-11 items-center gap-2 text-xs font-medium text-foreground">
              <span
                aria-hidden="true"
                className={cn('size-2 rounded-full', available ? 'bg-success' : 'bg-destructive')}
              />
              {statusLabel}
            </span>
          )}

          <button
            type="button"
            aria-expanded={expanded}
            aria-controls={trayId}
            onClick={() => onToggleExpanded(product.id)}
            className="inline-flex min-h-11 items-center gap-1 rounded-sm px-1 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
          >
            {t('mobile.ingredientsCount', { count: product.ingredients.length })}
            <ChevronDown
              aria-hidden="true"
              className={cn('size-4 transition-transform duration-200', expanded && 'rotate-180')}
            />
          </button>
        </div>
      </div>

      <div
        id={trayId}
        aria-hidden={!expanded}
        inert={!expanded}
        className={cn(
          'grid transition-[grid-template-rows] duration-300 ease-out motion-reduce:transition-none',
          expanded ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'
        )}
      >
        <div className="overflow-hidden">
          <div className="space-y-3 border-t border-dotted border-line2 px-4 pt-3 pb-4">
            <div className="space-y-1.5">
              <p className="text-xs font-medium text-muted-foreground">{t('form.ingredients')}</p>
              {product.ingredients.length > 0 ? (
                <ul className="flex flex-wrap gap-1.5">
                  {product.ingredients.map((ingredient) => (
                    <li
                      key={ingredient}
                      className="inline-flex items-center rounded-full bg-secondary px-2 py-1 text-xs text-secondary-foreground"
                    >
                      {ingredient}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-muted-foreground">{t('mobile.noIngredients')}</p>
              )}
            </div>

            {canManage && (
              <div className="grid gap-2">
                <Button
                  type="button"
                  className="w-full"
                  onClick={() => onEdit(product)}
                >
                  <Pencil aria-hidden="true" />
                  {t('editProduct')}
                </Button>
                {available && (
                  <Button
                    type="button"
                    variant="destructive-soft"
                    className="w-full"
                    onClick={() => onArchive(product)}
                  >
                    <Archive aria-hidden="true" />
                    {tCommon('actions.archive')}
                  </Button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}
