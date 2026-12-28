'use client';

import type { IngredientOption, ProductCatalogItem } from '@/modules/products/types';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Loader2 } from 'lucide-react';

import { cn } from '@/lib/utils';
import { Button } from '@/modules/core/ui/button';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/modules/core/ui/form';
import { Input } from '@/modules/core/ui/input';
import { SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/modules/core/ui/sheet';
import { Switch } from '@/modules/core/ui/switch';
import { Textarea } from '@/modules/core/ui/textarea';
import { Sheet } from '@/modules/core/ui/utils-sheet';
import { toast } from '@/modules/core/hooks/use-toast';
import { useDialogAction } from '@/modules/core/hooks/use-dialog-action';
import { mutateJson } from '@/modules/core/lib/api-client';
import { ProductIngredientsPicker } from '@/modules/dashboard/components/product-ingredients-picker';
import {
  createProductFormSchema,
  getProductFormDefaults,
  type ProductFormValues,
} from '@/modules/dashboard/components/product-form-schema';

interface ProductFormSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  product?: ProductCatalogItem;
  ingredients: IngredientOption[];
  onSuccess: () => void;
}

type SheetView = 'form' | 'picker';

export function ProductFormSheet({
  open,
  onOpenChange,
  product,
  ingredients,
  onSuccess,
}: ProductFormSheetProps) {
  const t = useTranslations('Features.dashboard.products.form');
  const tProducts = useTranslations('Features.dashboard.products');
  const tToast = useTranslations('Features.dashboard.products.toast');
  const [view, setView] = useState<SheetView>('form');
  const [pickerDraft, setPickerDraft] = useState<number[]>([]);
  const [pickerSearch, setPickerSearch] = useState('');
  const {
    isPending: isSaving,
    run,
    handleOpenChange,
  } = useDialogAction((nextOpen) => {
    if (!nextOpen) {
      setView('form');
      setPickerSearch('');
    }
    onOpenChange(nextOpen);
  });

  const formSchema = createProductFormSchema(t);
  const form = useForm<ProductFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: getProductFormDefaults(product),
  });

  const handleSheetOpenChange = (next: boolean) => {
    if (!next && view === 'picker') {
      setPickerSearch('');
      setView('form');
      return;
    }
    handleOpenChange(next);
  };

  const openPicker = () => {
    setPickerDraft(form.getValues('ingredientIds'));
    setPickerSearch('');
    setView('picker');
  };

  const togglePickerIngredient = (ingredientId: number, checked: boolean) => {
    setPickerDraft((current) =>
      checked
        ? Array.from(new Set([...current, ingredientId]))
        : current.filter((id) => id !== ingredientId)
    );
  };

  const donePicker = () => {
    form.setValue('ingredientIds', pickerDraft, {
      shouldValidate: true,
      shouldDirty: true,
    });
    setPickerSearch('');
    setView('form');
  };

  const cancelPicker = () => {
    setPickerSearch('');
    setView('form');
  };

  const handleSubmit = form.handleSubmit(async (values: ProductFormValues) => {
    await run(async () => {
      try {
        const url = product ? `/api/products/${product.id}` : '/api/products';
        const method = product ? 'PATCH' : 'POST';

        await mutateJson(url, {
          method,
          json: {
            name: values.name,
            description: values.description,
            price: values.price,
            available: values.available,
            ingredientIds: values.ingredientIds,
          },
          fallbackErrorMessage: t('saveFailed'),
        });

        toast({ title: product ? tToast('updated') : tToast('created') });

        onSuccess();
        return true;
      } catch (error) {
        toast({
          title: t('saveFailed'),
          description: error instanceof Error ? error.message : undefined,
          variant: 'destructive',
        });
        return false;
      }
    });
  });

  return (
    <Sheet
      open={open}
      onOpenChange={handleSheetOpenChange}
    >
      <SheetContent
        side="bottom"
        busy={isSaving}
        className={cn(
          'flex flex-col gap-0 rounded-t-xl p-0 data-[state=closed]:duration-300 data-[state=open]:duration-300',
          view === 'form' ? 'h-[92dvh] max-h-[92dvh]' : 'h-[85dvh] max-h-[85dvh]'
        )}
      >
        {view === 'form' ? (
          <Form {...form}>
            <form
              onSubmit={handleSubmit}
              className="flex min-h-0 flex-1 flex-col"
            >
              <SheetHeader className="shrink-0 space-y-1 border-b px-4 py-4 pr-12 text-left">
                <SheetTitle>{product ? t('editProductTitle') : t('addProductTitle')}</SheetTitle>
                <SheetDescription>
                  {product
                    ? tProducts('editProductDescription')
                    : tProducts('addProductDescription')}
                </SheetDescription>
              </SheetHeader>

              <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-4">
                <FormField
                  control={form.control}
                  name="name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel htmlFor="mobile-product-name">{t('name')}</FormLabel>
                      <FormControl>
                        <Input
                          id="mobile-product-name"
                          placeholder={t('namePlaceholder')}
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="price"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel htmlFor="mobile-product-price">{t('price')}</FormLabel>
                      <FormControl>
                        <Input
                          id="mobile-product-price"
                          type="number"
                          step="0.01"
                          min="0"
                          placeholder={t('pricePlaceholder')}
                          className="font-mono"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="description"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel htmlFor="mobile-product-description">{t('description')}</FormLabel>
                      <FormControl>
                        <Textarea
                          id="mobile-product-description"
                          rows={3}
                          placeholder={t('descriptionPlaceholder')}
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="available"
                  render={({ field }) => (
                    <FormItem className="flex flex-row items-center justify-between gap-3 rounded-md border p-3">
                      <FormLabel htmlFor="mobile-product-available">{t('available')}</FormLabel>
                      <FormControl>
                        <Switch
                          id="mobile-product-available"
                          checked={field.value}
                          onCheckedChange={field.onChange}
                        />
                      </FormControl>
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="ingredientIds"
                  render={({ field }) => {
                    const selectedIngredients = ingredients.filter((ingredient) =>
                      field.value.includes(ingredient.id)
                    );
                    return (
                      <FormItem>
                        <div className="space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-medium">{t('ingredients')}</span>
                            <span className="text-xs text-muted-foreground">
                              {t('ingredientsSelected', { count: field.value.length })}
                            </span>
                          </div>
                          {selectedIngredients.length > 0 ? (
                            <ul className="flex flex-wrap gap-1.5">
                              {selectedIngredients.map((ingredient) => (
                                <li
                                  key={ingredient.id}
                                  className="inline-flex items-center rounded-full bg-secondary px-2 py-1 text-xs text-secondary-foreground"
                                >
                                  {ingredient.name}
                                </li>
                              ))}
                            </ul>
                          ) : (
                            <p className="text-sm text-muted-foreground">
                              {t('noIngredientsSelected')}
                            </p>
                          )}
                          <Button
                            type="button"
                            variant="outline"
                            className="w-full"
                            onClick={openPicker}
                          >
                            {field.value.length > 0 ? t('editIngredients') : t('addIngredients')}
                          </Button>
                        </div>
                        <FormMessage />
                      </FormItem>
                    );
                  }}
                />
              </div>

              <div className="shrink-0 border-t bg-card px-4 py-3">
                <div className="grid grid-cols-2 gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => handleOpenChange(false)}
                    disabled={isSaving}
                  >
                    {t('cancel')}
                  </Button>
                  <Button
                    type="submit"
                    disabled={isSaving}
                  >
                    {isSaving && (
                      <Loader2
                        className="size-4 animate-spin"
                        aria-hidden="true"
                      />
                    )}
                    {isSaving ? t('saving') : t('save')}
                  </Button>
                </div>
              </div>
            </form>
          </Form>
        ) : (
          <ProductIngredientsPicker
            ingredients={ingredients}
            selectedIds={pickerDraft}
            search={pickerSearch}
            onSearchChange={setPickerSearch}
            onToggle={togglePickerIngredient}
            onDone={donePicker}
            onCancel={cancelPicker}
          />
        )}
      </SheetContent>
    </Sheet>
  );
}
