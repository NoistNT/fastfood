'use client';

import type { InventoryItem } from '@/modules/dashboard/inventory-queries';

import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { Loader2 } from 'lucide-react';
import { z } from 'zod';

import { Button } from '@/modules/core/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/modules/core/ui/dialog';
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/modules/core/ui/form';
import { Input } from '@/modules/core/ui/input';
import { Select } from '@/modules/core/ui/select';
import { MANUAL_INVENTORY_MOVEMENT_TYPES } from '@/lib/inventory-movements';
import { MAX_INVENTORY_ADJUSTMENT } from '@/lib/validation';
import { mutateJson } from '@/modules/core/lib/api-client';
import { toast } from '@/modules/core/hooks/use-toast';
import { useDialogAction } from '@/modules/core/hooks/use-dialog-action';
import { FormOptionalMarker } from '@/modules/dashboard/components/form-optional-marker';

interface AdjustStockDialogProps {
  item: InventoryItem | null;
  onOpenChange: (open: boolean) => void;
}

export function AdjustStockDialog({ item, onOpenChange }: AdjustStockDialogProps) {
  const t = useTranslations('Features.dashboard.inventory.inventoryTable.adjust');
  const tToast = useTranslations('Features.dashboard.inventory.toast');
  const router = useRouter();
  const {
    isPending: isSaving,
    run,
    handleOpenChange: guardOpenChange,
  } = useDialogAction(onOpenChange);

  const schema = z.object({
    type: z.enum(MANUAL_INVENTORY_MOVEMENT_TYPES),
    quantity: z
      .string()
      .trim()
      .refine(
        (value) => {
          const amount = Number(value);
          return (
            Number.isInteger(amount) && amount !== 0 && Math.abs(amount) <= MAX_INVENTORY_ADJUSTMENT
          );
        },
        { message: t('quantityInvalid') }
      ),
    reason: z.string().trim().max(200, t('reasonTooLong')).optional(),
  });
  type FormValues = z.infer<typeof schema>;

  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { type: 'in', quantity: '', reason: '' },
  });

  const handleOpenChange = (next: boolean) => {
    if (!guardOpenChange(next)) return;
    if (!next) form.reset();
  };

  const handleSubmit = form.handleSubmit(async (values) => {
    if (!item) return;
    await run(async () => {
      try {
        const amount = Math.abs(Number(values.quantity));
        const delta =
          values.type === 'out' ? -amount : values.type === 'in' ? amount : Number(values.quantity);
        await mutateJson('/api/inventory', {
          json: {
            inventoryId: item.id,
            quantity: delta,
            type: values.type,
            ...(values.reason?.trim() ? { reason: values.reason.trim() } : {}),
          },
          fallbackErrorMessage: t('failed'),
        });
        toast({ title: tToast('adjusted') });
        form.reset();
        router.refresh();
        return true;
      } catch (error) {
        toast({
          title: t('failed'),
          description: error instanceof Error ? error.message : undefined,
          variant: 'destructive',
        });
        return false;
      }
    });
  });

  return (
    <Dialog
      open={!!item}
      onOpenChange={handleOpenChange}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('title')}</DialogTitle>
          <DialogDescription>
            {t('description', { name: item?.ingredientName ?? '' })}
            {item ? ` ${t('currentStock', { quantity: item.quantity, unit: item.unit })}` : ''}
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form
            onSubmit={handleSubmit}
            className="space-y-4"
          >
            <FormField
              control={form.control}
              name="type"
              render={({ field }) => (
                <FormItem>
                  <FormLabel htmlFor="adjust-type">{t('type')}</FormLabel>
                  <FormControl>
                    <Select
                      id="adjust-type"
                      value={field.value}
                      onChange={(event) => field.onChange(event.target.value)}
                      className="w-full"
                    >
                      <option value="in">{t('typeIn')}</option>
                      <option value="out">{t('typeOut')}</option>
                      <option value="adjustment">{t('typeAdjustment')}</option>
                    </Select>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="quantity"
              render={({ field }) => (
                <FormItem>
                  <FormLabel htmlFor="adjust-quantity">{t('quantity')}</FormLabel>
                  <FormControl>
                    <Input
                      id="adjust-quantity"
                      type="number"
                      step="1"
                      {...field}
                    />
                  </FormControl>
                  <FormDescription>{t('quantityHint', { unit: item?.unit ?? '' })}</FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="reason"
              render={({ field }) => (
                <FormItem>
                  <FormLabel htmlFor="adjust-reason">
                    {t('reason')} <FormOptionalMarker label={t('optional')} />
                  </FormLabel>
                  <FormControl>
                    <Input
                      id="adjust-reason"
                      placeholder={t('reasonPlaceholder')}
                      autoComplete="off"
                      {...field}
                    />
                  </FormControl>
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
