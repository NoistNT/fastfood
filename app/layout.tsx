import type { Metadata, Viewport } from 'next';

import { NextIntlClientProvider } from 'next-intl';
import { getLocale, getMessages, getTranslations } from 'next-intl/server';
import { Inter as FontSans, JetBrains_Mono as FontMono } from 'next/font/google';

import { getSession } from '@/lib/auth/session';
import { cn } from '@/lib/utils';
import { DemoBanner } from '@/modules/core/components/demo-banner';
import { SkipToContent } from '@/modules/core/components/skip-to-content';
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
  const [messages, t, locale, session] = await Promise.all([
    getMessages(),
    getTranslations('Components'),
    getLocale(),
    getSession(),
  ]);
  // Seed the client auth context with the safe session projection only, so
  // authenticated renders don't flash a loading state or refetch /api/auth/session.
  const initialUser = session
    ? {
        id: session.id,
        name: session.name,
        email: session.email,
        lastLoginAt: session.lastLoginAt,
        deletedAt: session.deletedAt,
        createdAt: session.createdAt,
        updatedAt: session.updatedAt,
        roles: session.roles,
      }
    : null;

  return (
    <html
      suppressHydrationWarning
      lang={locale}
    >
      <body
        className={cn(
          'flex h-dvh flex-col overflow-hidden font-sans antialiased',
          fontSans.variable,
          fontMono.variable
        )}
      >
        <NextIntlClientProvider messages={messages}>
          <AuthProvider initialUser={initialUser}>
            <ThemeProvider
              disableTransitionOnChange
              enableSystem
              attribute="class"
              defaultTheme="system"
            >
              <SkipToContent />
              <Toaster />
              <DemoBanner />
              <main
                id="main-content"
                className="min-h-0 flex-1 overflow-y-auto"
                role="main"
                aria-label={t('main.landmark')}
              >
                <div className="h-full">{children}</div>
              </main>
            </ThemeProvider>
          </AuthProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
