import type { Metadata, Viewport } from 'next';

import { NextIntlClientProvider } from 'next-intl';
import { getLocale, getMessages } from 'next-intl/server';
import { Inter as FontSans, JetBrains_Mono as FontMono } from 'next/font/google';

import { APP_VIEWPORT, getRootMetadata } from '@/lib/app-metadata';
import { toSafeUser } from '@/lib/auth/safe-user';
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

export async function generateMetadata(): Promise<Metadata> {
  return getRootMetadata();
}

export const viewport: Viewport = APP_VIEWPORT;

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const [messages, locale, session] = await Promise.all([getMessages(), getLocale(), getSession()]);
  // Seed the client auth context with the safe session projection only, so
  // authenticated renders don't flash a loading state or refetch /api/auth/session.
  const initialUser = session ? toSafeUser(session) : null;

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
              <DemoBanner />
              <div
                className="relative min-h-0 flex-1 overflow-y-auto"
                data-app-scroll
              >
                <SkipToContent />
                <div className="h-full">{children}</div>
              </div>
              <Toaster />
            </ThemeProvider>
          </AuthProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
