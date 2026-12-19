'use client';

import type { OrderIntakeFormValues } from '@/modules/dashboard/intake-schema';
import type { UseFormReturn } from 'react-hook-form';

import { useTranslations } from 'next-intl';
import { Plus, X } from 'lucide-react';

import { formatMoney } from '@/lib/money';
import { Button } from '@/modules/core/ui/button';
import { FormField, FormItem, FormMessage } from '@/modules/core/ui/form';
import { Input } from '@/modules/core/ui/input';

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

  return (
    <fieldset className="space-y-3 rounded-md border p-4">
      <legend className="px-1 text-sm font-medium">{t('items')}</legend>

      {items.length === 0 && <p className="text-sm text-muted-foreground">{t('itemsRequired')}</p>}

      <ul className="space-y-2">
        {items.map((item, index) => (
          <li
            key={index}
            className="flex items-center gap-2"
          >
            <select
              aria-label={`${t('items')} ${index + 1}`}
              value={item.productId}
              onChange={(event) => onUpdateItem(index, { productId: Number(event.target.value) })}
              className="h-9 flex-1 rounded-md border border-input bg-background px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
            >
              <option
                value={0}
                disabled
              >
                {t('itemPlaceholder')}
              </option>
              {products.map((product) => (
                <option
                  key={product.id}
                  value={product.id}
                >
                  {product.name} · {formatMoney(product.price)}
                </option>
              ))}
            </select>
            <Input
              type="number"
              min={1}
              max={99}
              aria-label={`${t('quantity')} ${index + 1}`}
              value={item.quantity}
              onChange={(event) => onUpdateItem(index, { quantity: Number(event.target.value) })}
              className="w-20"
            />
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label={`${t('removeItem')} ${index + 1}`}
              onClick={() => onRemoveItem(index)}
            >
              <X className="h-4 w-4" />
            </Button>
          </li>
        ))}
      </ul>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onAddItem}
          disabled={products.length === 0}
        >
          <Plus
            className="mr-1 h-4 w-4"
            aria-hidden="true"
          />
          {t('addItem')}
        </Button>
      </div>
      {products.length === 0 && (
        <p
          role="alert"
          className="text-xs text-destructive"
        >
          {t('productsLoadFailed')}
        </p>
      )}
      <FormField
        control={form.control}
        name="items"
        render={() => (
          <FormItem>
            <FormMessage />
          </FormItem>
        )}
      />
    </fieldset>
  );
}
