'use client';

import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { AlertTriangle, Home, RefreshCw } from 'lucide-react';

import { Button } from '@/modules/core/ui/button';

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const t = useTranslations('Components.errors.general');

  if (error instanceof Error) {
    return (
      <div className="flex min-h-full flex-col items-center justify-center bg-background p-8">
        <div className="w-full max-w-md space-y-6 text-center">
          <div className="flex justify-center">
            <AlertTriangle
              className="h-16 w-16 text-destructive"
              aria-hidden="true"
            />
          </div>

          <div className="space-y-2">
            <h1 className="text-3xl font-bold text-foreground">{t('title')}</h1>
            <p className="text-muted-foreground">{t('description')}</p>
          </div>

          {process.env.NODE_ENV === 'development' && (
            <div className="text-left">
              <details className="rounded-md bg-muted p-4">
                <summary className="cursor-pointer text-sm font-medium">
                  {t('errorDetails')}
                </summary>
                <div className="mt-2 space-y-2 font-mono text-xs">
                  <div>
                    <strong>{t('errorName')}:</strong> {error.name}
                  </div>
                  <div>
                    <strong>{t('errorMessage')}:</strong> {error.message}
                  </div>
                  {error.digest && (
                    <div>
                      <strong>{t('errorDigest')}:</strong> {error.digest}
                    </div>
                  )}
                  {error.stack && (
                    <div>
                      <strong>{t('errorStack')}:</strong>
                      <pre className="mt-1 max-h-32 overflow-auto whitespace-pre-wrap text-xs">
                        {error.stack}
                      </pre>
                    </div>
                  )}
                </div>
              </details>
            </div>
          )}

          <div className="flex flex-col justify-center gap-3 sm:flex-row">
            <Button
              onClick={reset}
              variant="default"
            >
              <RefreshCw
                className="h-4 w-4"
                aria-hidden="true"
              />
              {t('tryAgain')}
            </Button>
            <Button
              asChild
              variant="outline"
            >
              <Link href="/dashboard">
                <Home
                  className="h-4 w-4"
                  aria-hidden="true"
                />
                {t('goHome')}
              </Link>
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return null;
}
