'use client';

import type { StaffSetupLink } from '@/modules/dashboard/components/staff-setup-link-dialog';

import { useMemo, useState } from 'react';
import { useTranslations } from 'next-intl';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { Loader2 } from 'lucide-react';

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
import { useCSRFToken } from '@/modules/core/hooks/use-csrf-token';

type StaffFormValues = {
  name: string;
  email: string;
  roleName: 'admin' | 'staff' | 'delivery';
};

interface StaffFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated: (state: StaffSetupLink) => void;
}

export function StaffFormDialog({ open, onOpenChange, onCreated }: StaffFormDialogProps) {
  const t = useTranslations('Features.dashboard.staff');
  const { getToken } = useCSRFToken();
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const staffFormSchema = useMemo(
    () =>
      z.object({
        name: z.string().trim().min(1, t('form.nameRequired')),
        email: z.email(t('form.emailInvalid')),
        roleName: z.enum(['admin', 'staff', 'delivery']),
      }),
    [t]
  );

  const form = useForm<StaffFormValues>({
    resolver: zodResolver(staffFormSchema),
    defaultValues: { name: '', email: '', roleName: 'staff' },
  });

  const roleOptions = useMemo(
    () => [
      { value: 'staff' as const, label: t('form.roleStaff') },
      { value: 'delivery' as const, label: t('form.roleDelivery') },
      { value: 'admin' as const, label: t('form.roleAdmin') },
    ],
    [t]
  );

  const handleOpenChange = (next: boolean) => {
    if (!next && isSaving) return;
    if (!next) {
      setError(null);
      form.reset();
    }
    onOpenChange(next);
  };

  const handleSubmit = form.handleSubmit(async (values) => {
    setIsSaving(true);
    setError(null);
    try {
      const csrfToken = await getToken();
      const response = await fetch('/api/staff', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(csrfToken ? { 'x-csrf-token': csrfToken } : {}),
        },
        body: JSON.stringify(values),
      });
      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.error?.message ?? t('form.saveFailed'));
      }
      const createdName = result.data?.staff?.name ?? values.name;
      const state: StaffSetupLink = {
        staffName: createdName,
        url: String(result.data?.setupUrl ?? ''),
        emailSent: Boolean(result.data?.emailSent),
      };
      form.reset();
      onCreated(state);
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : t('form.saveFailed'));
    } finally {
      setIsSaving(false);
    }
  });

  return (
    <Dialog
      open={open}
      onOpenChange={handleOpenChange}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('form.title')}</DialogTitle>
          <DialogDescription>{t('form.description')}</DialogDescription>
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
                  <FormLabel htmlFor="staff-name">{t('form.name')}</FormLabel>
                  <FormControl>
                    <Input
                      id="staff-name"
                      placeholder={t('form.namePlaceholder')}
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
              name="email"
              render={({ field }) => (
                <FormItem>
                  <FormLabel htmlFor="staff-email">{t('form.email')}</FormLabel>
                  <FormControl>
                    <Input
                      id="staff-email"
                      type="email"
                      placeholder={t('form.emailPlaceholder')}
                      autoComplete="email"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="roleName"
              render={({ field }) => (
                <FormItem>
                  <FormLabel htmlFor="staff-role">{t('form.role')}</FormLabel>
                  <FormControl>
                    <select
                      id="staff-role"
                      value={field.value}
                      onChange={(event) => field.onChange(event.target.value)}
                      className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
                    >
                      {roleOptions.map((option) => (
                        <option
                          key={option.value}
                          value={option.value}
                        >
                          {option.label}
                        </option>
                      ))}
                    </select>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            {error && (
              <p
                role="alert"
                className="text-sm text-destructive"
              >
                {error}
              </p>
            )}
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => handleOpenChange(false)}
                disabled={isSaving}
              >
                {t('form.cancel')}
              </Button>
              <Button
                type="submit"
                disabled={isSaving}
              >
                {isSaving && <Loader2 className="size-4 animate-spin" />}
                {isSaving ? t('form.saving') : t('form.save')}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
