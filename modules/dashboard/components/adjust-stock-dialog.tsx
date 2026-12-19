'use client';

import type { InventoryItem } from '@/modules/dashboard/inventory-queries';

import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { useState } from 'react';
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
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/modules/core/ui/form';
import { Input } from '@/modules/core/ui/input';
import { MANUAL_INVENTORY_MOVEMENT_TYPES } from '@/lib/inventory-movements';
import { MAX_INVENTORY_ADJUSTMENT } from '@/lib/validation';
import { useCSRFToken } from '@/modules/core/hooks/use-csrf-token';
import { toast } from '@/modules/core/hooks/use-toast';

interface AdjustStockDialogProps {
  item: InventoryItem | null;
  onOpenChange: (open: boolean) => void;
}

export function AdjustStockDialog({ item, onOpenChange }: AdjustStockDialogProps) {
  const t = useTranslations('Features.dashboard.inventory.inventoryTable.adjust');
  const tToast = useTranslations('Features.dashboard.inventory.toast');
  const router = useRouter();
  const { getToken } = useCSRFToken();
  const [isSaving, setIsSaving] = useState(false);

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
    reason: z.string().trim().max(200).optional(),
  });
  type FormValues = z.infer<typeof schema>;

  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { type: 'in', quantity: '', reason: '' },
  });

  const handleOpenChange = (next: boolean) => {
    if (!next && isSaving) return;
    if (!next) form.reset();
    onOpenChange(next);
  };

  const handleSubmit = form.handleSubmit(async (values) => {
    if (!item) return;
    setIsSaving(true);
    try {
      const csrfToken = await getToken();
      const amount = Math.abs(Number(values.quantity));
      const delta =
        values.type === 'out' ? -amount : values.type === 'in' ? amount : Number(values.quantity);
      const response = await fetch('/api/inventory', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(csrfToken ? { 'x-csrf-token': csrfToken } : {}),
        },
        body: JSON.stringify({
          inventoryId: item.id,
          quantity: delta,
          type: values.type,
          ...(values.reason?.trim() ? { reason: values.reason.trim() } : {}),
        }),
      });
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error?.message ?? t('failed'));
      }
      toast({ title: tToast('adjusted') });
      form.reset();
      onOpenChange(false);
      router.refresh();
    } catch (error) {
      toast({
        title: t('failed'),
        description: error instanceof Error ? error.message : undefined,
        variant: 'destructive',
      });
    } finally {
      setIsSaving(false);
    }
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
                    <select
                      id="adjust-type"
                      value={field.value}
                      onChange={(event) => field.onChange(event.target.value)}
                      className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
                    >
                      <option value="in">{t('typeIn')}</option>
                      <option value="out">{t('typeOut')}</option>
                      <option value="adjustment">{t('typeAdjustment')}</option>
                    </select>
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
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="reason"
              render={({ field }) => (
                <FormItem>
                  <FormLabel htmlFor="adjust-reason">{t('reason')}</FormLabel>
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
                variant="secondary"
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
