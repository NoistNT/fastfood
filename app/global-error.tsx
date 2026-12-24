'use client';

import { useSyncExternalStore } from 'react';
import { NextIntlClientProvider, useTranslations } from 'next-intl';
import { AlertTriangle, Home } from 'lucide-react';

import { normalizeThrownError } from '@/lib/thrown-error';
import enMessages from '@/messages/en.json';
import esMessages from '@/messages/es.json';
import { Button } from '@/modules/core/ui/button';

import '@/app/globals.css';

function getClientLocale(): 'en' | 'es' {
  const documentLang = document.documentElement.lang.trim().toLowerCase();
  const lang =
    documentLang && documentLang !== 'en'
      ? documentLang
      : navigator.language || documentLang || 'en';
  return lang.toLowerCase().startsWith('es') ? 'es' : 'en';
}

function subscribeLocale() {
  return () => {};
}

function GlobalErrorContent({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const t = useTranslations('Components.errors.general');
  const message = normalizeThrownError(error).message;

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-background p-8 font-sans text-foreground">
      <div className="w-full max-w-md space-y-6 text-center">
        <div className="flex justify-center">
          <AlertTriangle
            className="h-16 w-16 text-destructive"
            aria-hidden="true"
          />
        </div>
        <div className="space-y-2">
          <h1 className="text-2xl font-semibold tracking-tight">{t('title')}</h1>
          <p className="text-muted-foreground">{t('description')}</p>
          {process.env.NODE_ENV === 'development' && (
            <pre className="mt-4 overflow-auto rounded-md bg-muted p-4 text-left text-xs">
              {message}
            </pre>
          )}
        </div>
        <div className="flex flex-col justify-center gap-3 sm:flex-row">
          <Button
            type="button"
            onClick={reset}
          >
            {t('tryAgain')}
          </Button>
          <Button
            asChild
            variant="outline"
          >
            <a href="/dashboard">
              <Home
                className="h-4 w-4"
                aria-hidden="true"
              />
              {t('goHome')}
            </a>
          </Button>
        </div>
      </div>
    </div>
  );
}

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const locale = useSyncExternalStore(subscribeLocale, getClientLocale, () => 'en');

  const messages = locale === 'es' ? esMessages : enMessages;

  return (
    <html lang={locale}>
      <body>
        <main
          id="main-content"
          tabIndex={-1}
          className="min-h-dvh"
        >
          <NextIntlClientProvider
            locale={locale}
            messages={messages}
          >
            <GlobalErrorContent
              error={error}
              reset={reset}
            />
          </NextIntlClientProvider>
        </main>
      </body>
    </html>
  );
}
