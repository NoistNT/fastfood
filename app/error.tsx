'use client';

import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { AlertTriangle, Home, RefreshCw } from 'lucide-react';

import { Button } from '@/modules/core/ui/button';

function normalizeError(error: unknown): {
  name: string;
  message: string;
  stack?: string;
  digest?: string;
} {
  if (error instanceof Error) {
    const errorRecord = error as unknown as Record<string, unknown>;
    return {
      name: error.name || 'Error',
      message: error.message || String(error),
      stack: error.stack,
      digest: typeof errorRecord.digest === 'string' ? errorRecord.digest : undefined,
    };
  }
  const record =
    typeof error === 'object' && error !== null ? (error as Record<string, unknown>) : null;
  return {
    name: typeof record?.name === 'string' ? record.name : 'Error',
    message:
      typeof record?.message === 'string'
        ? record.message
        : typeof error === 'string'
          ? error
          : 'Unknown error',
    stack: typeof record?.stack === 'string' ? record.stack : undefined,
    digest: typeof record?.digest === 'string' ? record.digest : undefined,
  };
}

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const t = useTranslations('Components.errors.general');
  const details = normalizeError(error);

  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="flex min-h-full flex-col items-center justify-center bg-background p-8"
    >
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
              <summary className="cursor-pointer text-sm font-medium">{t('errorDetails')}</summary>
              <div className="mt-2 space-y-2 font-mono text-xs">
                <div>
                  <strong>{t('errorName')}:</strong> {details.name}
                </div>
                <div>
                  <strong>{t('errorMessage')}:</strong> {details.message}
                </div>
                {details.digest && (
                  <div>
                    <strong>{t('errorDigest')}:</strong> {details.digest}
                  </div>
                )}
                {details.stack && (
                  <div>
                    <strong>{t('errorStack')}:</strong>
                    <pre className="mt-1 max-h-32 overflow-auto whitespace-pre-wrap text-xs">
                      {details.stack}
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
    </main>
  );
}
