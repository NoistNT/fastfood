'use client';

import { useState, useEffect, useMemo } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { Loader2, Lock, Eye, EyeOff } from 'lucide-react';

import { Button } from '@/modules/core/ui/button';
import { Input } from '@/modules/core/ui/input';
import { Label } from '@/modules/core/ui/label';
import { useToast } from '@/modules/core/hooks/use-toast';
import { requestJson } from '@/modules/core/lib/api-client';
import { classifyAuthError } from '@/modules/core/lib/auth-errors';

type ResetPasswordForm = {
  password: string;
  confirmPassword: string;
};

export default function ResetPasswordPage() {
  const { toast } = useToast();
  const router = useRouter();
  const searchParams = useSearchParams();
  const t = useTranslations('Features.auth.resetPassword');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const resetPasswordSchema = useMemo(
    () =>
      z
        .object({
          password: z
            .string()
            .min(8, t('passwordMin'))
            .max(100, t('passwordMax'))
            .regex(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/, t('passwordPattern')),
          confirmPassword: z.string(),
        })
        .refine((data) => data.password === data.confirmPassword, {
          message: t('passwordMismatch'),
          path: ['confirmPassword'],
        }),
    [t]
  );

  const token = searchParams.get('token');

  // Keyboard navigation
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      // Allow form submission with Ctrl/Cmd + Enter
      if ((event.ctrlKey || event.metaKey) && event.key === 'Enter' && !isSubmitting && token) {
        event.preventDefault();
        const form = document.querySelector('form');
        if (form) {
          form.requestSubmit();
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isSubmitting, token]);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ResetPasswordForm>({
    resolver: zodResolver(resetPasswordSchema),
  });

  useEffect(() => {
    if (!token) {
      toast({
        title: t('toast.invalidLink.title'),
        description: t('toast.invalidLink.description'),
        variant: 'destructive',
      });
      router.push('/login');
    }
  }, [token, toast, router, t]);

  const onSubmit = async (data: ResetPasswordForm) => {
    if (!token) return;

    setIsSubmitting(true);
    try {
      await requestJson('/api/auth/password-reset/reset', {
        method: 'POST',
        json: {
          token,
          password: data.password,
          confirmPassword: data.confirmPassword,
        },
        fallbackErrorMessage: t('toast.error.description'),
      });
      toast({
        title: t('toast.success.title'),
        description: t('toast.success.description'),
      });
      router.push('/login');
    } catch (error) {
      const kind = classifyAuthError(error);
      if (kind === 'validation') {
        toast({
          title: t('toast.invalidLink.title'),
          description: t('toast.invalidLink.description'),
          variant: 'destructive',
        });
        return;
      }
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

  if (!token) {
    return (
      <main
        id="main-content"
        tabIndex={-1}
        role="status"
        aria-live="polite"
        className="flex min-h-full items-center justify-center bg-background px-4 py-8"
      >
        <div className="flex flex-col items-center space-y-4">
          <Loader2
            className="h-8 w-8 animate-spin text-primary"
            aria-hidden="true"
          />
          <p className="text-muted-foreground">{t('redirecting')}</p>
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
        aria-labelledby="reset-password-heading"
      >
        <header className="text-center">
          <div className="flex justify-center mb-4">
            <div className="rounded-full bg-primary/10 p-3">
              <Lock
                className="h-8 w-8 text-primary"
                aria-hidden="true"
              />
            </div>
          </div>
          <h1
            id="reset-password-heading"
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
          aria-labelledby="reset-password-heading"
          noValidate
        >
          <div className="space-y-2">
            <Label htmlFor="password">{t('passwordLabel')}</Label>
            <div className="relative">
              <Input
                id="password"
                type={showPassword ? 'text' : 'password'}
                placeholder={t('passwordPlaceholder')}
                {...register('password')}
                aria-label={t('passwordLabel')}
                className={errors.password ? 'border-destructive pr-12' : 'pr-12'}
                aria-required="true"
                aria-invalid={errors.password ? 'true' : 'false'}
                aria-describedby={
                  errors.password ? 'password-requirements password-error' : 'password-requirements'
                }
                autoComplete="new-password"
                disabled={isSubmitting}
              />
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                className="absolute right-0 top-1/2 -translate-y-1/2"
                onClick={() => setShowPassword(!showPassword)}
                aria-label={showPassword ? t('hidePassword') : t('showPassword')}
                aria-pressed={showPassword}
                disabled={isSubmitting}
              >
                {showPassword ? (
                  <EyeOff
                    className="size-4 text-muted-foreground"
                    aria-hidden="true"
                  />
                ) : (
                  <Eye
                    className="size-4 text-muted-foreground"
                    aria-hidden="true"
                  />
                )}
              </Button>
            </div>
            <p
              id="password-requirements"
              className="text-xs text-muted-foreground"
            >
              {t('passwordRequirements')}
            </p>
            {errors.password && (
              <p
                id="password-error"
                className="text-sm text-destructive"
                role="alert"
                aria-live="polite"
              >
                {errors.password.message}
              </p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="confirmPassword">{t('confirmPasswordLabel')}</Label>
            <div className="relative">
              <Input
                id="confirmPassword"
                type={showConfirmPassword ? 'text' : 'password'}
                placeholder={t('confirmPasswordPlaceholder')}
                {...register('confirmPassword')}
                aria-label={t('confirmPasswordLabel')}
                className={errors.confirmPassword ? 'border-destructive pr-12' : 'pr-12'}
                aria-required="true"
                aria-invalid={errors.confirmPassword ? 'true' : 'false'}
                aria-describedby={errors.confirmPassword ? 'confirm-password-error' : undefined}
                autoComplete="new-password"
                disabled={isSubmitting}
              />
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                className="absolute right-0 top-1/2 -translate-y-1/2"
                onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                aria-label={
                  showConfirmPassword ? t('hideConfirmPassword') : t('showConfirmPassword')
                }
                aria-pressed={showConfirmPassword}
                disabled={isSubmitting}
              >
                {showConfirmPassword ? (
                  <EyeOff
                    className="size-4 text-muted-foreground"
                    aria-hidden="true"
                  />
                ) : (
                  <Eye
                    className="size-4 text-muted-foreground"
                    aria-hidden="true"
                  />
                )}
              </Button>
            </div>
            {errors.confirmPassword && (
              <p
                id="confirm-password-error"
                className="text-sm text-destructive"
                role="alert"
                aria-live="polite"
              >
                {errors.confirmPassword.message}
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
