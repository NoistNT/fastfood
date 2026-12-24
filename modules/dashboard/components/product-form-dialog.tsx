'use client';

import type { IngredientOption, ProductCatalogItem } from '@/modules/products/types';

import { useTranslations } from 'next-intl';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { z } from 'zod';
import { Loader2, Search } from 'lucide-react';

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/modules/core/ui/dialog';
import { Button } from '@/modules/core/ui/button';
import { Checkbox } from '@/modules/core/ui/checkbox';
import { Switch } from '@/modules/core/ui/switch';
import { Input } from '@/modules/core/ui/input';
import { Textarea } from '@/modules/core/ui/textarea';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/modules/core/ui/form';
import { isValidPositiveMoney } from '@/lib/money';
import { mutateJson } from '@/modules/core/lib/api-client';
import { toast } from '@/modules/core/hooks/use-toast';
import { useDialogAction } from '@/modules/core/hooks/use-dialog-action';

interface ProductFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  product?: ProductCatalogItem;
  ingredients: IngredientOption[];
  onSuccess: () => void;
}

export function ProductFormDialog({
  open,
  onOpenChange,
  product,
  ingredients,
  onSuccess,
}: ProductFormDialogProps) {
  const t = useTranslations('Features.dashboard.products.form');
  const tProducts = useTranslations('Features.dashboard.products');
  const tToast = useTranslations('Features.dashboard.products.toast');
  const { isPending: isSaving, run, handleOpenChange } = useDialogAction(onOpenChange);
  const [ingredientSearch, setIngredientSearch] = useState('');

  const formSchema = z.object({
    name: z.string().trim().min(1, t('nameRequired')).max(120, t('nameTooLong')),
    price: z
      .string()
      .min(1, t('priceInvalid'))
      .refine((val) => isValidPositiveMoney(val), { message: t('priceInvalid') }),
    description: z.string().optional(),
    available: z.boolean(),
    ingredientIds: z.array(z.number()),
  });

  type FormValues = z.infer<typeof formSchema>;

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      name: product?.name ?? '',
      price: product?.price ?? '',
      description: product?.description ?? '',
      available: product?.available ?? true,
      ingredientIds: product?.ingredientIds ?? [],
    },
  });

  const toggleIngredient = (id: number, checked: boolean) => {
    const current = form.getValues('ingredientIds');
    form.setValue(
      'ingredientIds',
      checked ? Array.from(new Set([...current, id])) : current.filter((i) => i !== id),
      { shouldValidate: true }
    );
  };

  const handleSubmit = form.handleSubmit(async (values: FormValues) => {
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
    <Dialog
      open={open}
      onOpenChange={handleOpenChange}
    >
      <DialogContent className="flex max-h-[calc(100dvh-2rem)] w-full max-w-[calc(100%-2rem)] flex-col gap-0 overflow-hidden p-0 sm:max-w-2xl">
        <DialogHeader className="shrink-0 border-b px-6 py-5 pr-12">
          <DialogTitle>{product ? t('editProductTitle') : t('addProductTitle')}</DialogTitle>
          <DialogDescription>
            {product ? tProducts('editProductDescription') : tProducts('addProductDescription')}
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form
            onSubmit={handleSubmit}
            className="flex min-h-0 flex-1 flex-col"
          >
            <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-6 py-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <FormField
                  control={form.control}
                  name="name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel htmlFor="product-name">{t('name')}</FormLabel>
                      <FormControl>
                        <Input
                          id="product-name"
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
                      <FormLabel htmlFor="product-price">{t('price')}</FormLabel>
                      <FormControl>
                        <Input
                          id="product-price"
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
              </div>

              <FormField
                control={form.control}
                name="description"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel htmlFor="product-description">{t('description')}</FormLabel>
                    <FormControl>
                      <Textarea
                        id="product-description"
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
                  <FormItem className="flex flex-row items-center justify-between rounded-lg border p-3">
                    <div className="space-y-0.5">
                      <FormLabel htmlFor="product-available">{t('available')}</FormLabel>
                    </div>
                    <FormControl>
                      <Switch
                        id="product-available"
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
                  const query = ingredientSearch.trim().toLowerCase();
                  const visibleIngredients = ingredients.filter(
                    (ingredient) =>
                      field.value.includes(ingredient.id) ||
                      !query ||
                      ingredient.name.toLowerCase().includes(query)
                  );

                  return (
                    <FormItem>
                      <fieldset className="space-y-2">
                        <legend className="text-sm leading-none font-medium">
                          {t('ingredients')}
                        </legend>
                        <p className="text-sm text-muted-foreground">{t('ingredientsHint')}</p>
                        <div className="space-y-2">
                          <div className="relative">
                            <Search
                              className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                              aria-hidden="true"
                            />
                            <Input
                              value={ingredientSearch}
                              onChange={(event) => setIngredientSearch(event.target.value)}
                              placeholder={t('ingredientsSearch')}
                              aria-label={t('ingredientsSearch')}
                              className="pl-8"
                            />
                          </div>
                          <p
                            aria-live="polite"
                            className="text-xs text-muted-foreground"
                          >
                            {t('ingredientsSelected', { count: field.value.length })}
                          </p>
                          <div className="grid max-h-56 grid-cols-1 gap-1 overflow-y-auto rounded-md border p-2 sm:grid-cols-2">
                            {ingredients.length === 0 ? (
                              <p className="col-span-full px-2 py-2 text-sm text-muted-foreground">
                                {t('ingredientsEmpty')}
                              </p>
                            ) : visibleIngredients.length === 0 ? (
                              <p className="col-span-full px-2 py-2 text-sm text-muted-foreground">
                                {t('ingredientsNoMatches')}
                              </p>
                            ) : (
                              visibleIngredients.map((ingredient) => (
                                <label
                                  key={ingredient.id}
                                  htmlFor={`product-ingredient-${ingredient.id}`}
                                  className="flex min-h-11 cursor-pointer items-center gap-3 rounded-md px-2 py-2 text-sm transition-colors hover:bg-muted/50"
                                >
                                  <Checkbox
                                    id={`product-ingredient-${ingredient.id}`}
                                    checked={field.value.includes(ingredient.id)}
                                    onCheckedChange={(checked) =>
                                      toggleIngredient(ingredient.id, checked === true)
                                    }
                                  />
                                  <span>
                                    {ingredient.name}
                                    <span className="text-muted-foreground">
                                      {' '}
                                      ({ingredient.unit})
                                    </span>
                                  </span>
                                </label>
                              ))
                            )}
                          </div>
                        </div>
                      </fieldset>
                      <FormMessage />
                    </FormItem>
                  );
                }}
              />
            </div>

            <DialogFooter className="shrink-0 border-t bg-background px-6 py-4">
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
                    className="mr-2 h-4 w-4 animate-spin"
                    aria-hidden="true"
                  />
                )}
                {isSaving ? t('saving') : t('save')}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
