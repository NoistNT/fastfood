'use client';

import type { OrderIntakeFormValues } from '@/modules/dashboard/intake-schema';
import type { UseFormReturn } from 'react-hook-form';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { Plus, X } from 'lucide-react';

import { formatMoney } from '@/lib/money';
import { Button } from '@/modules/core/ui/button';
import { Input } from '@/modules/core/ui/input';
import { Select } from '@/modules/core/ui/select';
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
  onAddItem: () => void;
  onUpdateItem: (index: number, patch: Partial<{ productId: number; quantity: number }>) => void;
  onRemoveItem: (index: number) => void;
}

export function OrderIntakeItemsEditor({
  form,
  items,
  products,
  onAddItem,
  onUpdateItem,
  onRemoveItem,
}: OrderIntakeItemsEditorProps) {
  const t = useTranslations('Features.dashboard.intake');
  const locale = useLocale();
  const router = useRouter();
  const [productQuery, setProductQuery] = useState('');
  const itemsError = getFieldErrorMessage(form.formState.errors.items);

  const showProductFilter = products.length > 5;
  const filteredProducts = useMemo(() => {
    const normalized = productQuery.trim().toLowerCase();
    if (!normalized) return products;
    return products.filter((product) => product.name.toLowerCase().includes(normalized));
  }, [productQuery, products]);

  return (
    <fieldset
      className="min-w-0 scroll-mb-24 space-y-3 rounded-md border p-4"
      aria-describedby={itemsError ? 'intake-items-error' : undefined}
    >
      <legend className="px-1 text-sm font-medium">
        {t('items')}
        <span
          className="ml-0.5 text-destructive"
          aria-hidden="true"
        >
          *
        </span>
        <span className="sr-only"> ({t('required')})</span>
      </legend>

      {showProductFilter && (
        <div className="min-w-0 space-y-1">
          <label
            htmlFor="intake-product-search"
            className="text-xs font-medium text-muted-foreground"
          >
            {t('productSearchLabel')}
          </label>
          <Input
            id="intake-product-search"
            type="search"
            value={productQuery}
            onChange={(event) => setProductQuery(event.target.value)}
            placeholder={t('productSearchPlaceholder')}
            className="min-w-0"
          />
          {productQuery.trim() && filteredProducts.length === 0 && (
            <p
              role="status"
              className="text-xs text-muted-foreground"
            >
              {t('productsFilterEmpty')}
            </p>
          )}
        </div>
      )}

      <ul className="min-w-0 space-y-2">
        {items.map((item, index) => {
          const { productError, quantityError } = getItemRowErrors(
            form.formState.errors.items,
            index
          );
          const selectedProduct = products.find((product) => product.id === item.productId);
          const visibleProducts =
            selectedProduct && !filteredProducts.includes(selectedProduct)
              ? [selectedProduct, ...filteredProducts]
              : filteredProducts;
          const subtotal = getIntakeLineSubtotal(selectedProduct, item.quantity);
          const productId = `intake-item-product-${index}`;
          const productErrorId = `${productId}-error`;
          const quantityId = `intake-item-quantity-${index}`;
          const quantityErrorId = `${quantityId}-error`;

          return (
            <li
              key={index}
              className="min-w-0 space-y-2 rounded-md border p-3"
            >
              <div className="min-w-0 space-y-1">
                <label
                  htmlFor={productId}
                  className="text-xs font-medium text-muted-foreground"
                >
                  {t('itemProduct')}
                </label>
                <Select
                  id={productId}
                  aria-label={`${t('items')} ${index + 1} · ${t('itemProduct')}`}
                  value={item.productId}
                  onChange={(event) =>
                    onUpdateItem(index, { productId: Number(event.target.value) })
                  }
                  className="min-w-0 w-full flex-1 scroll-mb-24"
                  aria-required="true"
                  aria-invalid={Boolean(productError)}
                  aria-describedby={productError ? productErrorId : undefined}
                >
                  <option
                    value={0}
                    disabled
                  >
                    {t('itemPlaceholder')}
                  </option>
                  {visibleProducts.map((product) => (
                    <option
                      key={product.id}
                      value={product.id}
                    >
                      {product.name} · {formatMoney(product.price, { locale })}
                    </option>
                  ))}
                </Select>
                {productError && (
                  <p
                    id={productErrorId}
                    role="alert"
                    className="text-sm text-destructive"
                  >
                    {productError}
                  </p>
                )}
              </div>
              <div className="grid min-w-0 grid-cols-[5.5rem_minmax(0,1fr)_auto] items-end gap-2 sm:gap-3">
                <div className="min-w-0 space-y-1">
                  <label
                    htmlFor={quantityId}
                    className="text-xs font-medium text-muted-foreground"
                  >
                    {t('quantity')}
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
                    aria-required="true"
                    aria-invalid={Boolean(quantityError)}
                    aria-describedby={quantityError ? quantityErrorId : undefined}
                    className="w-full min-w-0 scroll-mb-24"
                  />
                </div>
                <div className="min-w-0 pb-1.5">
                  <p className="text-xs text-muted-foreground">{t('lineSubtotal')}</p>
                  <p className="truncate font-mono text-sm">
                    {subtotal !== null ? formatMoney(subtotal, { locale }) : '—'}
                  </p>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label={`${t('removeItem')} ${index + 1}`}
                  onClick={() => onRemoveItem(index)}
                >
                  <X
                    className="h-4 w-4"
                    aria-hidden="true"
                  />
                </Button>
              </div>
              {quantityError && (
                <p
                  id={quantityErrorId}
                  role="alert"
                  className="text-sm text-destructive"
                >
                  {quantityError}
                </p>
              )}
            </li>
          );
        })}
      </ul>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button
          id="intake-add-item"
          type="button"
          variant="outline"
          size="sm"
          onClick={onAddItem}
          disabled={products.length === 0}
          className="scroll-mb-24"
        >
          <Plus
            className="mr-1 h-4 w-4"
            aria-hidden="true"
          />
          {t('addItem')}
        </Button>
      </div>
      {itemsError && (
        <p
          id="intake-items-error"
          role="alert"
          className="scroll-mb-24 text-sm text-destructive"
        >
          {itemsError}
        </p>
      )}
      {products.length === 0 && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-dashed p-3"
        >
          <p className="text-sm text-muted-foreground">{t('catalogEmpty')}</p>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => router.refresh()}
          >
            {t('retry')}
          </Button>
        </div>
      )}
    </fieldset>
  );
}
