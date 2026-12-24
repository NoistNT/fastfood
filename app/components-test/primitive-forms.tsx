'use client';

import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslations } from 'next-intl';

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
import { Label } from '@/modules/core/ui/label';
import { PasswordRevealButton, usePasswordReveal } from '@/modules/core/ui/password-reveal';

export function PasswordFieldPreview() {
  const t = useTranslations('ComponentsTest.forms');
  const reveal = usePasswordReveal();

  return (
    <div className="space-y-2">
      <Label htmlFor="ct-password">{t('password')}</Label>
      <div className="flex items-center gap-2">
        <Input
          id="ct-password"
          type={reveal.inputType}
          defaultValue={t('passwordValue')}
        />
        <PasswordRevealButton
          visible={reveal.visible}
          onToggle={reveal.toggle}
          showLabel={t('showPassword')}
          hideLabel={t('hidePassword')}
        />
      </div>
    </div>
  );
}

export function FormPrimitivesPreview() {
  const t = useTranslations('ComponentsTest.forms');
  const errorMessage = t('errorMessage');
  const form = useForm<{
    requiredField: string;
    optionalField: string;
    errorField: string;
  }>({
    defaultValues: { requiredField: '', optionalField: '', errorField: '' },
    mode: 'onSubmit',
  });

  useEffect(() => {
    form.setError('errorField', { type: 'custom', message: errorMessage });
  }, [errorMessage, form]);

  return (
    <Form {...form}>
      <div className="space-y-4">
        <FormField
          control={form.control}
          name="requiredField"
          render={({ field }) => (
            <FormItem>
              <FormLabel required>{t('requiredExample')}</FormLabel>
              <FormControl>
                <Input
                  placeholder={t('emailPlaceholder')}
                  {...field}
                />
              </FormControl>
              <FormDescription>{t('formDescription')}</FormDescription>
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="optionalField"
          render={({ field }) => (
            <FormItem>
              <FormLabel optional>{t('optionalExample')}</FormLabel>
              <FormControl>
                <Input
                  placeholder={t('optionalPlaceholder')}
                  {...field}
                />
              </FormControl>
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="errorField"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t('errorExample')}</FormLabel>
              <FormControl>
                <Input
                  placeholder={t('enhancedPlaceholder')}
                  {...field}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
      </div>
    </Form>
  );
}
