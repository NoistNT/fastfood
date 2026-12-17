import type { Metadata, Viewport } from 'next';

import { NextIntlClientProvider } from 'next-intl';
import { getMessages, getTranslations } from 'next-intl/server';
import { Inter as FontSans, JetBrains_Mono as FontMono } from 'next/font/google';

import { cn } from '@/lib/utils';
import { DemoBanner } from '@/modules/core/components/demo-banner';
import { SkipToContent } from '@/modules/core/components/skip-to-content';
import { PageTransition } from '@/modules/core/components/page-transition';
import { QueryProvider } from '@/modules/core/components/query-provider';
import { KeyboardShortcuts } from '@/modules/core/components/keyboard-shortcuts';
import { ThemeProvider } from '@/modules/core/theme-provider';
import { Toaster } from '@/modules/core/ui/toaster';
import { AuthProvider } from '@/modules/auth/context/auth-context';
import '@/app/globals.css';

const fontSans = FontSans({
  subsets: ['latin'],
  variable: '--font-inter',
});

const fontMono = FontMono({
  subsets: ['latin'],
  variable: '--font-jetbrains-mono',
});

export const metadata: Metadata = {
  title: {
    default: 'FastFood Operations',
    template: '%s | FastFood Operations',
  },
  description: 'Internal operations dashboard for orders, kitchen, and inventory.',
  manifest: '/manifest.json',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'FastFood Ops',
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#f2eee9' },
    { media: '(prefers-color-scheme: dark)', color: '#141210' },
  ],
};

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const messages = await getMessages();
  const t = await getTranslations('Components');

  return (
    <html
      suppressHydrationWarning
      lang="en"
    >
      <body
        className={cn(
          'min-h-screen flex flex-col font-sans antialiased',
          fontSans.variable,
          fontMono.variable
        )}
      >
        <NextIntlClientProvider messages={messages}>
          <AuthProvider>
            <ThemeProvider
              disableTransitionOnChange
              enableSystem
              attribute="class"
              defaultTheme="system"
            >
              <QueryProvider>
                <SkipToContent />
                <KeyboardShortcuts />
                <Toaster />
                <DemoBanner />
                <main
                  id="main-content"
                  className="grow"
                  role="main"
                  aria-label={t('main.landmark')}
                >
                  <PageTransition>{children}</PageTransition>
                </main>
              </QueryProvider>
            </ThemeProvider>
          </AuthProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
