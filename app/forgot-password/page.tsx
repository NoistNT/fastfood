'use client';

import { useState, useEffect, useMemo, useRef } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { Loader2, Mail } from 'lucide-react';

import { Button } from '@/modules/core/ui/button';
import { Input } from '@/modules/core/ui/input';
import { Label } from '@/modules/core/ui/label';
import { useToast } from '@/modules/core/hooks/use-toast';
import { requestJson } from '@/modules/core/lib/api-client';
import { classifyAuthError } from '@/modules/core/lib/auth-errors';

type ForgotPasswordForm = {
  email: string;
};

export default function ForgotPasswordPage() {
  const { toast } = useToast();
  const t = useTranslations('Features.auth.forgotPassword');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isEmailSent, setIsEmailSent] = useState(false);
  const successHeadingRef = useRef<HTMLHeadingElement>(null);
  const forgotPasswordSchema = useMemo(
    () =>
      z.object({
        email: z.email(t('emailInvalid')),
      }),
    [t]
  );

  useEffect(() => {
    if (isEmailSent) {
      successHeadingRef.current?.focus({ preventScroll: true });
    }
  }, [isEmailSent]);

  // Keyboard navigation
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      // Allow form submission with Ctrl/Cmd + Enter
      if ((event.ctrlKey || event.metaKey) && event.key === 'Enter' && !isSubmitting) {
        event.preventDefault();
        const form = document.querySelector('form');
        if (form) {
          form.requestSubmit();
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isSubmitting]);

  const {
    register,
    handleSubmit,
    formState: { errors },
    getValues,
  } = useForm<ForgotPasswordForm>({
    resolver: zodResolver(forgotPasswordSchema),
  });

  const onSubmit = async (data: ForgotPasswordForm) => {
    setIsSubmitting(true);
    try {
      await requestJson('/api/auth/password-reset/request', {
        method: 'POST',
        json: { email: data.email },
        fallbackErrorMessage: t('toast.error.description'),
      });
      setIsEmailSent(true);
    } catch (error) {
      const kind = classifyAuthError(error);
      const descriptionKey =
        kind === 'rateLimited'
          ? 'toast.error.rateLimited'
          : kind === 'network'
            ? 'toast.error.network'
            : 'toast.error.description';
      toast({
        title: t('toast.error.title'),
        description: t(descriptionKey),
        variant: 'destructive',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isEmailSent) {
    return (
      <main
        id="main-content"
        tabIndex={-1}
        className="flex min-h-full items-center justify-center bg-background px-4 py-8"
      >
        <div className="w-full max-w-md space-y-8 rounded-lg border bg-card p-8 text-center">
          <div className="flex justify-center">
            <div className="rounded-full bg-success/15 p-3">
              <Mail
                className="h-8 w-8 text-success"
                aria-hidden="true"
              />
            </div>
          </div>
          <header>
            <h1
              ref={successHeadingRef}
              tabIndex={-1}
              className="text-2xl font-semibold tracking-tight focus:outline-none"
            >
              {t('emailSent.title')}
            </h1>
            <p className="text-muted-foreground mt-2">
              {t('emailSent.description')}{' '}
              <span className="font-medium text-foreground">{getValues('email')}</span>
            </p>
          </header>
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">
              {t('emailSent.notReceived')} {t('emailSent.checkSpam')}{' '}
              <button
                type="button"
                onClick={() => setIsEmailSent(false)}
                className="font-medium text-primary transition-colors hover:text-primary/80"
              >
                {t('emailSent.tryAgain')}
              </button>
            </p>
            <Button
              asChild
              variant="outline"
              className="w-full"
            >
              <Link href="/login">{t('backToLogin')}</Link>
            </Button>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="flex min-h-full items-center justify-center bg-background px-4 py-8"
    >
      <section
        className="w-full max-w-md space-y-8 rounded-lg border bg-card p-8"
        aria-labelledby="forgot-password-heading"
      >
        <header className="text-center">
          <h1
            id="forgot-password-heading"
            className="text-2xl font-semibold tracking-tight"
          >
            {t('title')}
          </h1>
          <p className="text-muted-foreground mt-2">{t('description')}</p>
        </header>

        <form
          method="post"
          onSubmit={handleSubmit(onSubmit)}
          className="space-y-6"
          aria-labelledby="forgot-password-heading"
          noValidate
        >
          <div className="space-y-2">
            <Label htmlFor="email">{t('emailLabel')}</Label>
            <Input
              id="email"
              type="email"
              placeholder={t('emailPlaceholder')}
              {...register('email')}
              className={errors.email ? 'border-destructive' : ''}
              aria-required="true"
              aria-invalid={errors.email ? 'true' : 'false'}
              aria-describedby={errors.email ? 'email-error' : undefined}
              autoComplete="email"
              disabled={isSubmitting}
            />
            {errors.email && (
              <p
                id="email-error"
                className="text-sm text-destructive"
                role="alert"
                aria-live="polite"
              >
                {errors.email.message}
              </p>
            )}
          </div>

          <Button
            type="submit"
            className="w-full"
            disabled={isSubmitting}
            aria-disabled={isSubmitting}
          >
            {isSubmitting ? (
              <>
                <Loader2
                  className="mr-2 h-4 w-4 animate-spin"
                  aria-hidden="true"
                />
                {t('submittingButton')}
              </>
            ) : (
              t('submitButton')
            )}
          </Button>
        </form>

        <div className="mt-6 text-center">
          <Link
            href="/login"
            className={
              isSubmitting
                ? 'pointer-events-none text-sm font-medium text-primary opacity-50 transition-colors'
                : 'text-sm font-medium text-primary transition-colors hover:text-primary/80'
            }
            tabIndex={isSubmitting ? -1 : undefined}
            aria-disabled={isSubmitting || undefined}
          >
            {t('backToLogin')}
          </Link>
        </div>
      </section>
    </main>
  );
}
