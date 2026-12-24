'use client';

import type { InventoryItem } from '@/modules/products/ingredients';

import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect } from 'react';
import { z } from 'zod';
import { Loader2 } from 'lucide-react';

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/modules/core/ui/dialog';
import { Button } from '@/modules/core/ui/button';
import { Input } from '@/modules/core/ui/input';
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/modules/core/ui/form';
import { isValidMoney } from '@/lib/money';
import { MAX_INT4 } from '@/lib/validation';
import { mutateJson } from '@/modules/core/lib/api-client';
import { toast } from '@/modules/core/hooks/use-toast';
import { useDialogAction } from '@/modules/core/hooks/use-dialog-action';

interface IngredientFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  item?: InventoryItem | null;
}

export function IngredientFormDialog({ open, onOpenChange, item }: IngredientFormDialogProps) {
  const t = useTranslations('Features.dashboard.inventory.inventoryTable.form');
  const tEdit = useTranslations('Features.dashboard.inventory.inventoryTable.edit');
  const tToast = useTranslations('Features.dashboard.inventory.toast');
  const router = useRouter();
  const { isPending: isSaving, run, handleOpenChange } = useDialogAction(onOpenChange);

  const formSchema = z.object({
    name: z.string().trim().min(1, t('nameRequired')).max(120, t('nameTooLong')),
    unit: z.string().trim().min(1, t('unitRequired')).max(20, t('unitTooLong')),
    price: z.string().refine((value) => isValidMoney(value), t('priceInvalid')),
    minThreshold: z
      .string()
      .refine(
        (value) => value.trim() === '' || (/^\d+$/.test(value.trim()) && Number(value) <= MAX_INT4),
        t('thresholdInvalid')
      )
      .optional(),
  });

  type FormValues = z.infer<typeof formSchema>;

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: { name: '', unit: '', price: '', minThreshold: '' },
  });

  useEffect(() => {
    if (open) {
      form.reset({
        name: item?.ingredientName ?? '',
        unit: item?.unit ?? '',
        price: item?.price ?? '',
        minThreshold: item ? String(item.minThreshold) : '',
      });
    }
  }, [open, item, form]);

  const handleSubmit = form.handleSubmit(async (values: FormValues) => {
    await run(async () => {
      try {
        await mutateJson(item ? `/api/ingredients/${item.ingredientId}` : '/api/ingredients', {
          method: item ? 'PATCH' : 'POST',
          json: {
            name: values.name,
            unit: values.unit,
            price: values.price,
            ...(values.minThreshold?.trim()
              ? { minThreshold: parseInt(values.minThreshold, 10) }
              : {}),
          },
          fallbackErrorMessage: t('saveFailed'),
        });

        toast({ title: item ? tToast('updated') : tToast('created') });
        form.reset();
        router.refresh();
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
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{item ? tEdit('title') : t('titleCreate')}</DialogTitle>
          <DialogDescription>{item ? tEdit('description') : t('description')}</DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form
            onSubmit={handleSubmit}
            className="space-y-4"
          >
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel htmlFor="ingredient-name">{t('name')}</FormLabel>
                  <FormControl>
                    <Input
                      id="ingredient-name"
                      placeholder={t('namePlaceholder')}
                      autoComplete="off"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <div className="grid gap-3 sm:grid-cols-2">
              <FormField
                control={form.control}
                name="unit"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel htmlFor="ingredient-unit">{t('unit')}</FormLabel>
                    <FormControl>
                      <Input
                        id="ingredient-unit"
                        placeholder={t('unitPlaceholder')}
                        autoComplete="off"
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
                    <FormLabel htmlFor="ingredient-price">{t('price')}</FormLabel>
                    <FormControl>
                      <Input
                        id="ingredient-price"
                        inputMode="decimal"
                        placeholder={t('pricePlaceholder')}
                        autoComplete="off"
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
              name="minThreshold"
              render={({ field }) => (
                <FormItem>
                  <FormLabel
                    htmlFor="ingredient-threshold"
                    optional
                  >
                    {t('threshold')}
                  </FormLabel>
                  <FormControl>
                    <Input
                      id="ingredient-threshold"
                      type="number"
                      min={0}
                      className="font-mono"
                      {...field}
                    />
                  </FormControl>
                  <FormDescription>{t('thresholdHint')}</FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
            <DialogFooter>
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
                {isSaving ? (
                  <>
                    <Loader2
                      className="mr-2 h-4 w-4 animate-spin"
                      aria-hidden="true"
                    />
                    {t('saving')}
                  </>
                ) : item ? (
                  tEdit('save')
                ) : (
                  t('save')
                )}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
