'use client';

import type { CustomerRecord } from '@/modules/customers/types';

import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect, useState } from 'react';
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
import { Textarea } from '@/modules/core/ui/textarea';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/modules/core/ui/form';
import { ApiError, mutateJson } from '@/modules/core/lib/api-client';
import { parseDuplicateCustomer } from '@/modules/dashboard/client-contracts';
import { toast } from '@/modules/core/hooks/use-toast';
import { useDialogAction } from '@/modules/core/hooks/use-dialog-action';
import { FormOptionalMarker } from '@/modules/dashboard/components/form-optional-marker';
import { INTAKE_LIMITS } from '@/modules/orders/intake-contract';

interface DuplicatePhoneState {
  customer: CustomerRecord;
}

interface CustomerFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  customer?: CustomerRecord | null;
  onSuccess: () => void;
  onOpenExisting?: (customer: CustomerRecord) => void;
  onMerge?: (customer: CustomerRecord) => void;
}

export function CustomerFormDialog({
  open,
  onOpenChange,
  customer,
  onSuccess,
  onOpenExisting,
  onMerge,
}: CustomerFormDialogProps) {
  const t = useTranslations('Features.dashboard.customers.form');
  const tToast = useTranslations('Features.dashboard.customers.toast');
  const {
    isPending: isSaving,
    run,
    handleOpenChange: guardOpenChange,
  } = useDialogAction(onOpenChange);
  const [duplicate, setDuplicate] = useState<DuplicatePhoneState | null>(null);

  const formSchema = z.object({
    name: z
      .string()
      .trim()
      .min(1, t('nameRequired'))
      .max(INTAKE_LIMITS.customerName, t('nameTooLong')),
    phoneNumber: z.string().trim().max(INTAKE_LIMITS.customerPhone, t('phoneTooLong')).optional(),
    address: z.string().trim().max(INTAKE_LIMITS.longText, t('addressTooLong')).optional(),
    notes: z.string().trim().max(INTAKE_LIMITS.longText, t('notesTooLong')).optional(),
  });

  type FormValues = z.infer<typeof formSchema>;

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: { name: '', phoneNumber: '', address: '', notes: '' },
  });

  useEffect(() => {
    if (open) {
      form.reset({
        name: customer?.name ?? '',
        phoneNumber: customer?.phoneNumber ?? '',
        address: customer?.address ?? '',
        notes: customer?.notes ?? '',
      });
    }
  }, [open, customer, form]);

  const handleOpenChange = (next: boolean) => {
    if (next) setDuplicate(null);
    guardOpenChange(next);
  };

  const handleSubmit = form.handleSubmit(async (values: FormValues) => {
    setDuplicate(null);
    await run(async () => {
      try {
        const url = customer ? `/api/customers/${customer.id}/edit` : '/api/customers';
        await mutateJson(url, {
          json: {
            name: values.name,
            phoneNumber: values.phoneNumber,
            address: values.address,
            notes: values.notes,
          },
          fallbackErrorMessage: t('saveFailed'),
        });

        toast({ title: customer ? tToast('updated') : tToast('created') });

        onSuccess();
        return true;
      } catch (error) {
        if (error instanceof ApiError) {
          const existing = parseDuplicateCustomer(error.details);
          if (existing) {
            setDuplicate({ customer: existing });
            return false;
          }
        }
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
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{customer ? t('titleEdit') : t('titleCreate')}</DialogTitle>
          <DialogDescription>{t('description')}</DialogDescription>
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
                  <FormLabel htmlFor="customer-name">{t('fullName')}</FormLabel>
                  <FormControl>
                    <Input
                      id="customer-name"
                      placeholder={t('fullNamePlaceholder')}
                      autoComplete="name"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="phoneNumber"
              render={({ field }) => (
                <FormItem>
                  <FormLabel htmlFor="customer-phone">
                    {t('phone')} <FormOptionalMarker label={t('optional')} />
                  </FormLabel>
                  <FormControl>
                    <Input
                      id="customer-phone"
                      type="tel"
                      placeholder={t('phonePlaceholder')}
                      autoComplete="tel"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="address"
              render={({ field }) => (
                <FormItem>
                  <FormLabel htmlFor="customer-address">
                    {t('address')} <FormOptionalMarker label={t('optional')} />
                  </FormLabel>
                  <FormControl>
                    <Input
                      id="customer-address"
                      placeholder={t('addressPlaceholder')}
                      autoComplete="street-address"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="notes"
              render={({ field }) => (
                <FormItem>
                  <FormLabel htmlFor="customer-notes">
                    {t('notes')} <FormOptionalMarker label={t('optional')} />
                  </FormLabel>
                  <FormControl>
                    <Textarea
                      id="customer-notes"
                      rows={3}
                      placeholder={t('notesPlaceholder')}
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {duplicate && (
              <div
                role="alert"
                className="space-y-2 rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm"
              >
                <p className="text-destructive">
                  {t('duplicatePhone', { name: duplicate.customer.name })}
                </p>
                <div className="flex flex-wrap gap-2">
                  {onOpenExisting ? (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => onOpenExisting(duplicate.customer)}
                    >
                      {t('openExisting')}
                    </Button>
                  ) : (
                    <Button
                      asChild
                      variant="outline"
                      size="sm"
                    >
                      <Link href={`/dashboard/customers/${duplicate.customer.id}`}>
                        {t('openExisting')}
                      </Link>
                    </Button>
                  )}
                  {customer && onMerge && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => onMerge(customer)}
                    >
                      {t('mergeFromForm')}
                    </Button>
                  )}
                </div>
              </div>
            )}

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
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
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
