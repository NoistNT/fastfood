'use client';

import type { DirectoryCustomer } from '@/modules/customers/types';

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
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/modules/core/ui/form';
import { useCSRFToken } from '@/modules/core/hooks/use-csrf-token';
import { toast } from '@/modules/core/hooks/use-toast';

export type { DirectoryCustomer };

interface DuplicatePhoneState {
  customer: DirectoryCustomer;
}

interface CustomerFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  customer?: DirectoryCustomer | null;
  onSuccess: () => void;
  onOpenExisting?: (customer: DirectoryCustomer) => void;
}

export function CustomerFormDialog({
  open,
  onOpenChange,
  customer,
  onSuccess,
  onOpenExisting,
}: CustomerFormDialogProps) {
  const t = useTranslations('Features.dashboard.customers.form');
  const tToast = useTranslations('Features.dashboard.customers.toast');
  const { getToken } = useCSRFToken();
  const [isSaving, setIsSaving] = useState(false);
  const [duplicate, setDuplicate] = useState<DuplicatePhoneState | null>(null);

  const formSchema = z.object({
    name: z.string().trim().min(1, t('nameRequired')).max(120),
    phoneNumber: z.string().trim().max(40).optional(),
    address: z.string().trim().max(500).optional(),
    notes: z.string().trim().max(500).optional(),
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
    if (!next && isSaving) return;
    if (next) setDuplicate(null);
    onOpenChange(next);
  };

  const handleSubmit = form.handleSubmit(async (values: FormValues) => {
    setIsSaving(true);
    setDuplicate(null);
    try {
      const csrfToken = await getToken();
      const url = customer ? `/api/customers/${customer.id}/edit` : '/api/customers';
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(csrfToken ? { 'x-csrf-token': csrfToken } : {}),
        },
        body: JSON.stringify({
          name: values.name,
          phoneNumber: values.phoneNumber,
          address: values.address,
          notes: values.notes,
        }),
      });

      if (!response.ok) {
        const error = await response.json();
        const existing = error.error?.details?.customer as DirectoryCustomer | undefined;
        if (existing) {
          setDuplicate({ customer: existing });
          return;
        }
        throw new Error(error.error?.message ?? t('saveFailed'));
      }

      toast({ title: customer ? tToast('updated') : tToast('created') });

      onSuccess();
      onOpenChange(false);
    } catch (error) {
      toast({
        title: t('saveFailed'),
        description: error instanceof Error ? error.message : undefined,
        variant: 'destructive',
      });
    } finally {
      setIsSaving(false);
    }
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
                  <FormLabel htmlFor="customer-phone">{t('phone')}</FormLabel>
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
                  <FormLabel htmlFor="customer-address">{t('address')}</FormLabel>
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
                  <FormLabel htmlFor="customer-notes">{t('notes')}</FormLabel>
                  <FormControl>
                    <Input
                      id="customer-notes"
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
              </div>
            )}

            <DialogFooter>
              <Button
                type="button"
                variant="secondary"
                onClick={() => handleOpenChange(false)}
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
