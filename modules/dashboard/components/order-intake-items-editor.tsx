'use client';

import type { OrderIntakeFormValues } from '@/modules/dashboard/intake-schema';
import type { KeyboardEvent } from 'react';
import type { UseFormReturn } from 'react-hook-form';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { Plus, Search, X } from 'lucide-react';

import { formatMoney } from '@/lib/money';
import { Button } from '@/modules/core/ui/button';
import { Input } from '@/modules/core/ui/input';
import { RequiredFieldIndicator } from '@/modules/core/ui/form';
import {
  getFieldErrorMessage,
  getIntakeLineSubtotal,
  getItemRowErrors,
} from '@/modules/dashboard/intake-schema';
import { INTAKE_LIMITS } from '@/modules/orders/intake-contract';

export interface ProductOption {
  id: number;
  name: string;
  price: string;
}

interface OrderIntakeItemsEditorProps {
  form: UseFormReturn<OrderIntakeFormValues>;
  items: OrderIntakeFormValues['items'];
  products: ProductOption[];
  onAddProduct: (productId: number) => void;
  onUpdateItem: (index: number, patch: Partial<{ productId: number; quantity: number }>) => void;
  onRemoveItem: (index: number) => void;
}

const MAX_QUICK_RESULTS = 8;

export function OrderIntakeItemsEditor({
  form,
  items,
  products,
  onAddProduct,
  onUpdateItem,
  onRemoveItem,
}: OrderIntakeItemsEditorProps) {
  const t = useTranslations('Features.dashboard.intake');
  const locale = useLocale();
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [focused, setFocused] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const itemsError = getFieldErrorMessage(form.formState.errors.items);
  const productErrorIds = items.flatMap((_, index) =>
    getItemRowErrors(form.formState.errors.items, index).productError
      ? [`intake-item-product-error-${index}`]
      : []
  );
  const hasProductError = productErrorIds.length > 0;
  const productDescribedBy =
    [itemsError ? 'intake-items-error' : null, ...productErrorIds].filter(Boolean).join(' ') ||
    undefined;

  const normalizedQuery = query.trim().toLowerCase();
  const filteredProducts = useMemo(() => {
    const matches = normalizedQuery
      ? products.filter((product) => product.name.toLowerCase().includes(normalizedQuery))
      : products;
    return matches.slice(0, MAX_QUICK_RESULTS);
  }, [normalizedQuery, products]);

  const showResults = focused || normalizedQuery.length > 0;

  const selectProduct = (productId: number) => {
    onAddProduct(productId);
    setQuery('');
    setActiveIndex(-1);
    form.clearErrors('items');
  };

  const handleSearchKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown' && filteredProducts.length > 0) {
      event.preventDefault();
      setActiveIndex((index) => (index < filteredProducts.length - 1 ? index + 1 : 0));
    } else if (event.key === 'ArrowUp' && filteredProducts.length > 0) {
      event.preventDefault();
      setActiveIndex((index) => (index <= 0 ? filteredProducts.length - 1 : index - 1));
    } else if (event.key === 'Enter' && filteredProducts.length > 0) {
      event.preventDefault();
      const product = filteredProducts[activeIndex] ?? filteredProducts[0];
      if (product) selectProduct(product.id);
    } else if (event.key === 'Escape' && query.length > 0) {
      event.preventDefault();
      setQuery('');
      setActiveIndex(-1);
    }
  };

  return (
    <div className="min-w-0 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
          {t('items')}
          <RequiredFieldIndicator />
        </h2>
        <span className="text-xs text-muted-foreground">{t('searchMenuHint')}</span>
      </div>

      {products.length === 0 ? (
        <div
          role="status"
          className="flex flex-col gap-2 rounded-lg bg-muted/40 p-3 sm:flex-row sm:items-center sm:justify-between"
        >
          <p className="text-sm text-muted-foreground">{t('catalogEmpty')}</p>
          <Button
            id="intake-catalog-retry"
            type="button"
            size="sm"
            variant="outline"
            onClick={() => router.refresh()}
          >
            {t('retry')}
          </Button>
        </div>
      ) : (
        <div className="min-w-0">
          <div className="relative min-w-0">
            <Search className="absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
            <Input
              id="intake-product-search"
              role="combobox"
              aria-label={t('productSearchLabel')}
              aria-expanded={showResults && filteredProducts.length > 0}
              aria-controls={
                showResults && filteredProducts.length > 0 ? 'intake-product-results' : undefined
              }
              aria-autocomplete="list"
              aria-invalid={Boolean(itemsError) || hasProductError}
              aria-describedby={productDescribedBy}
              aria-activedescendant={
                activeIndex >= 0 && filteredProducts[activeIndex]
                  ? `intake-product-option-${filteredProducts[activeIndex].id}`
                  : undefined
              }
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setActiveIndex(-1);
              }}
              onFocus={() => setFocused(true)}
              onBlur={() => setFocused(false)}
              onKeyDown={handleSearchKeyDown}
              placeholder={t('productQuickAddPlaceholder')}
              className="min-w-0 pl-8 scroll-mb-24"
            />
          </div>
          {showResults && normalizedQuery && filteredProducts.length === 0 && (
            <p
              role="status"
              className="mt-2 text-xs text-muted-foreground"
            >
              {t('productsFilterEmpty')}
            </p>
          )}
          {showResults && filteredProducts.length > 0 && (
            <ul
              id="intake-product-results"
              role="listbox"
              aria-label={t('items')}
              className="mt-1.5 divide-y divide-border overflow-hidden rounded-lg border bg-popover shadow-md"
            >
              {filteredProducts.map((product, index) => (
                <li
                  key={product.id}
                  id={`intake-product-option-${product.id}`}
                  role="option"
                  aria-selected={index === activeIndex}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => selectProduct(product.id)}
                  onMouseEnter={() => setActiveIndex(index)}
                  className={`flex min-h-11 cursor-pointer items-center justify-between gap-3 px-3 text-sm transition-colors hover:bg-accent ${
                    index === activeIndex ? 'bg-accent' : ''
                  }`}
                >
                  <span className="min-w-0 truncate">{product.name}</span>
                  <span className="flex shrink-0 items-center gap-2">
                    <span className="font-mono text-xs text-muted-foreground">
                      {formatMoney(product.price, { locale })}
                    </span>
                    <Plus
                      className="size-3.5 text-primary"
                      aria-hidden="true"
                    />
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {items.length === 0 ? (
        <p className="text-xs text-muted-foreground">{t('noItemsYet')}</p>
      ) : (
        <ul className="min-w-0 divide-y divide-border/70 border-t border-border/70">
          {items.map((item, index) => {
            const { productError, quantityError } = getItemRowErrors(
              form.formState.errors.items,
              index
            );
            const selectedProduct = products.find((product) => product.id === item.productId);
            const subtotal = getIntakeLineSubtotal(selectedProduct, item.quantity);
            const quantityId = `intake-item-quantity-${index}`;
            const quantityErrorId = `${quantityId}-error`;
            const hasRowError = Boolean(quantityError ?? productError);

            return (
              <li
                key={index}
                className="flex min-w-0 flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex min-w-0 items-baseline gap-2">
                  <span className="font-mono text-xs text-muted-foreground">{item.quantity}×</span>
                  <span className="min-w-0 truncate text-sm font-medium">
                    {selectedProduct?.name ?? t('itemPlaceholder')}
                  </span>
                </div>
                <div className="flex min-w-0 shrink-0 items-center justify-end gap-2">
                  <label
                    htmlFor={quantityId}
                    className="sr-only"
                  >
                    {t('quantity')} {index + 1}
                  </label>
                  <Input
                    id={quantityId}
                    type="number"
                    inputMode="numeric"
                    min={INTAKE_LIMITS.minQuantity}
                    max={INTAKE_LIMITS.maxQuantity}
                    step={1}
                    aria-label={`${t('quantity')} ${index + 1}`}
                    value={item.quantity}
                    onChange={(event) =>
                      onUpdateItem(index, { quantity: Number(event.target.value) })
                    }
                    onBlur={() => void form.trigger('items')}
                    aria-required="true"
                    aria-invalid={Boolean(quantityError)}
                    aria-describedby={quantityError ? quantityErrorId : undefined}
                    className="h-9 w-16 text-center font-mono text-xs scroll-mb-24"
                  />
                  <span className="w-16 text-right font-mono text-xs">
                    {subtotal !== null ? formatMoney(subtotal, { locale }) : '—'}
                  </span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    aria-label={`${t('removeItem')} ${index + 1}`}
                    onClick={() => onRemoveItem(index)}
                  >
                    <X
                      className="size-4"
                      aria-hidden="true"
                    />
                  </Button>
                </div>
                {hasRowError && (
                  <div className="w-full space-y-1 sm:basis-full">
                    {productError && (
                      <p
                        id={`intake-item-product-error-${index}`}
                        role="alert"
                        className="text-xs text-destructive"
                      >
                        {productError}
                      </p>
                    )}
                    {quantityError && (
                      <p
                        id={quantityErrorId}
                        role="alert"
                        className="text-xs text-destructive"
                      >
                        {quantityError}
                      </p>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {itemsError && (
        <p
          id="intake-items-error"
          role="alert"
          className="scroll-mb-24 text-xs text-destructive"
        >
          {itemsError}
        </p>
      )}
    </div>
  );
}
