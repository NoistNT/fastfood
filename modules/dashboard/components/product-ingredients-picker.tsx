'use client';

import type { IngredientOption } from '@/modules/products/types';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { X } from 'lucide-react';

import { Button } from '@/modules/core/ui/button';
import { Checkbox } from '@/modules/core/ui/checkbox';
import { SheetDescription, SheetHeader, SheetTitle } from '@/modules/core/ui/sheet';
import { ProductSearchInput } from '@/modules/dashboard/components/product-search-input';

interface ProductIngredientsPickerProps {
  ingredients: IngredientOption[];
  initialSelectedIds: number[];
  onDone: (selectedIds: number[]) => void;
  onCancel: () => void;
}

export function ProductIngredientsPicker({
  ingredients,
  initialSelectedIds,
  onDone,
  onCancel,
}: ProductIngredientsPickerProps) {
  const t = useTranslations('Features.dashboard.products.form');
  const tProducts = useTranslations('Features.dashboard.products');
  const [selectedIds, setSelectedIds] = useState<number[]>(initialSelectedIds);
  const [search, setSearch] = useState('');
  const query = search.trim().toLowerCase();
  const orderedIngredients = [...ingredients].sort((a, b) => a.name.localeCompare(b.name));
  const visibleIngredients = orderedIngredients.filter(
    (ingredient) => !query || ingredient.name.toLowerCase().includes(query)
  );
  const selectedIngredients = orderedIngredients.filter((ingredient) =>
    selectedIds.includes(ingredient.id)
  );

  const toggleIngredient = (ingredientId: number, checked: boolean) => {
    setSelectedIds((current) =>
      checked
        ? Array.from(new Set([...current, ingredientId]))
        : current.filter((id) => id !== ingredientId)
    );
  };

  return (
    <>
      <SheetHeader className="shrink-0 space-y-1 border-b px-4 py-4 pr-12 text-left">
        <SheetTitle>{tProducts('picker.title')}</SheetTitle>
        <SheetDescription>{t('ingredientsHint')}</SheetDescription>
      </SheetHeader>

      {selectedIngredients.length > 0 && (
        <div className="shrink-0 border-b px-4 py-3">
          <div className="flex max-h-24 flex-wrap gap-1.5 overflow-y-auto">
            {selectedIngredients.map((ingredient) => (
              <button
                key={ingredient.id}
                type="button"
                aria-label={tProducts('picker.remove', { name: ingredient.name })}
                onClick={() => toggleIngredient(ingredient.id, false)}
                className="inline-flex min-h-11 items-center gap-1 rounded-full border bg-secondary px-3 text-xs font-medium text-secondary-foreground transition-colors hover:bg-secondary/80"
              >
                {ingredient.name}
                <X
                  className="size-3.5"
                  aria-hidden="true"
                />
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="shrink-0 px-4 py-3">
        <ProductSearchInput
          value={search}
          onChange={setSearch}
          placeholder={t('ingredientsSearch')}
          ariaLabel={t('ingredientsSearch')}
        />
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-3">
        {ingredients.length === 0 ? (
          <p className="px-2 py-3 text-sm text-muted-foreground">{t('ingredientsEmpty')}</p>
        ) : visibleIngredients.length === 0 ? (
          <p className="px-2 py-3 text-sm text-muted-foreground">{t('ingredientsNoMatches')}</p>
        ) : (
          <div className="space-y-1">
            {visibleIngredients.map((ingredient) => {
              const checkboxId = `picker-ingredient-${ingredient.id}`;
              return (
                <label
                  key={ingredient.id}
                  htmlFor={checkboxId}
                  className="flex min-h-12 cursor-pointer items-center gap-3 rounded-md px-2 text-sm transition-colors hover:bg-muted/50"
                >
                  <Checkbox
                    id={checkboxId}
                    checked={selectedIds.includes(ingredient.id)}
                    onCheckedChange={(checked) => toggleIngredient(ingredient.id, checked === true)}
                  />
                  <span className="min-w-0 flex-1 truncate">{ingredient.name}</span>
                  <span className="shrink-0 font-mono text-xs text-muted-foreground">
                    {ingredient.unit}
                  </span>
                </label>
              );
            })}
          </div>
        )}
      </div>

      <div className="shrink-0 space-y-2 border-t bg-card px-4 py-3">
        <p
          role="status"
          aria-live="polite"
          className="text-xs text-muted-foreground"
        >
          {t('ingredientsSelected', { count: selectedIds.length })}
        </p>
        <div className="grid grid-cols-2 gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={onCancel}
          >
            {t('cancel')}
          </Button>
          <Button
            type="button"
            onClick={() => onDone(selectedIds)}
          >
            {tProducts('picker.done')}
          </Button>
        </div>
      </div>
    </>
  );
}
