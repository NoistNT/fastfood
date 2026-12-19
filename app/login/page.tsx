'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { Eye, EyeOff, Loader2, UtensilsCrossed } from 'lucide-react';

import { Button } from '@/modules/core/ui/button';
import { EnhancedInput } from '@/modules/core/ui/enhanced-input';
import { useAuth } from '@/modules/auth/context/auth-context';
import { type AuthErrorKind } from '@/modules/core/lib/auth-errors';

type LoginForm = {
  email: string;
  password: string;
};

const LOGIN_ERROR_KEYS: Record<AuthErrorKind, string> = {
  invalidCredentials: 'errors.invalidCredentials',
  rateLimited: 'errors.rateLimited',
  network: 'errors.network',
  validation: 'errors.generic',
  generic: 'errors.generic',
};

export default function LoginPage() {
  const { login, loginError, isAuthenticated, loading, user } = useAuth();
  const router = useRouter();
  const t = useTranslations('Features.auth.login');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [failedLogin, setFailedLogin] = useState(false);
  const [thrownError, setThrownError] = useState<AuthErrorKind | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const loginSchema = useMemo(
    () =>
      z.object({
        email: z.email(t('validation.emailInvalid')),
        password: z.string().min(1, t('validation.passwordRequired')),
      }),
    [t]
  );

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<LoginForm>({
    resolver: zodResolver(loginSchema),
  });

  // Demo-only quick fill. Public credentials by design (shown in the UI);
  // rendered solely when NEXT_PUBLIC_DEMO_MODE is set — forks never see it.
  const isDemoMode = process.env.NEXT_PUBLIC_DEMO_MODE === 'true';
  const fillDemoCredentials = (email: string, password: string) => {
    setValue('email', email, { shouldValidate: true });
    setValue('password', password, { shouldValidate: true });
  };

  useEffect(() => {
    if (isAuthenticated && !loading && user) {
      router.push('/dashboard');
    }
  }, [isAuthenticated, loading, router, user]);

  const onSubmit = async (data: LoginForm) => {
    setIsSubmitting(true);
    setFailedLogin(false);
    setThrownError(null);
    try {
      const success = await login(data.email, data.password);
      if (!success) setFailedLogin(true);
    } catch {
      setThrownError('generic');
      setFailedLogin(true);
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isAuthenticated && !loading) return null;

  const isFormDisabled = loading || isSubmitting;
  const errorKind = thrownError ?? (failedLogin ? (loginError ?? 'generic') : null);
  const errorMessage = errorKind ? t(LOGIN_ERROR_KEYS[errorKind]) : null;

  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="flex min-h-full items-center justify-center bg-background px-4 py-10"
    >
      <section
        className="relative w-full max-w-md space-y-8 rounded-2xl border bg-card p-8 shadow-[0_1px_2px_rgba(0,0,0,0.04)]"
        aria-labelledby="login-heading"
        aria-busy={isFormDisabled || undefined}
      >
        {(loading || isSubmitting) && (
          <div
            role="status"
            aria-live="polite"
            className="absolute inset-0 z-10 flex items-center justify-center rounded-2xl bg-background/80 backdrop-blur-sm"
          >
            <div className="flex flex-col items-center space-y-2">
              <Loader2
                className="h-8 w-8 animate-spin text-primary"
                aria-hidden="true"
              />
              <p className="text-sm text-muted-foreground">
                {isSubmitting ? t('submitting') : t('checkingSession')}
              </p>
            </div>
          </div>
        )}
        <header className="space-y-3 text-center">
          <div className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-sm">
            <UtensilsCrossed
              className="size-6"
              aria-hidden="true"
            />
          </div>
          <div className="space-y-1.5">
            <h1
              id="login-heading"
              className="text-2xl font-semibold tracking-tight"
            >
              {t('title')}
            </h1>
            <p className="text-muted-foreground">{t('description')}</p>
          </div>
        </header>
        <form
          method="post"
          onSubmit={handleSubmit(onSubmit)}
          className="space-y-6"
          aria-labelledby="login-heading"
          aria-describedby={errorMessage ? 'login-error' : undefined}
          aria-busy={isSubmitting || undefined}
          inert={isFormDisabled || undefined}
          noValidate
        >
          <EnhancedInput
            {...register('email')}
            type="email"
            label={t('emailLabel')}
            placeholder={t('emailPlaceholder')}
            autoComplete="email"
            disabled={isFormDisabled}
            error={errors.email}
          />
          <EnhancedInput
            {...register('password')}
            type={showPassword ? 'text' : 'password'}
            label={t('passwordLabel')}
            placeholder={t('passwordPlaceholder')}
            autoComplete="current-password"
            disabled={isFormDisabled}
            error={errors.password}
            endAdornment={
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                onClick={() => setShowPassword((visible) => !visible)}
                aria-label={showPassword ? t('hidePassword') : t('showPassword')}
                aria-pressed={showPassword}
                disabled={isFormDisabled}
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
            }
          />
          {errorMessage && (
            <div
              id="login-error"
              role="alert"
              className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive"
            >
              {errorMessage}
            </div>
          )}
          <Button
            type="submit"
            className="w-full"
            disabled={isFormDisabled}
            aria-disabled={isFormDisabled}
            aria-busy={isSubmitting || undefined}
          >
            {isSubmitting ? (
              <>
                <Loader2
                  className="mr-2 h-4 w-4 animate-spin"
                  aria-hidden="true"
                />
                {t('submitting')}
              </>
            ) : (
              t('submit')
            )}
          </Button>
        </form>

        {/* Links */}
        <div
          className="mt-6 space-y-4 text-center"
          inert={isFormDisabled || undefined}
        >
          {isDemoMode && (
            <div className="flex flex-wrap justify-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isFormDisabled}
                onClick={() => fillDemoCredentials('bob.brown@example.com', 'StaffDemo2026')}
              >
                {t('tryAsStaff')}
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isFormDisabled}
                onClick={() => fillDemoCredentials('john.doe@example.com', 'AdminDemo2026')}
              >
                {t('tryAsAdmin')}
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isFormDisabled}
                onClick={() => fillDemoCredentials('dana.driver@example.com', 'DeliveryDemo2026')}
              >
                {t('tryAsDelivery')}
              </Button>
            </div>
          )}
          <div>
            <Link
              href="/forgot-password"
              className="text-sm font-medium text-primary hover:text-primary/80 transition-colors"
              tabIndex={isFormDisabled ? -1 : undefined}
              aria-disabled={isFormDisabled || undefined}
            >
              {t('forgotPasswordLink')}
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
