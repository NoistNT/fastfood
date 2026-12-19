import type { TestLocale } from '@/test/utils/message-resolver';

import { existsSync } from 'node:fs';

import { beforeEach, describe, expect, it, vi } from 'vitest';

const localeState = vi.hoisted<{ current: TestLocale }>(() => ({ current: 'en' }));

vi.mock('next-intl/server', async () => {
  const { createTestTranslatorForLocale } = await import('@/test/utils/message-resolver');
  return {
    getLocale: async () => localeState.current,
    getMessages: async () => ({}),
    getTranslations: async (namespace: string) =>
      createTestTranslatorForLocale(localeState.current)(namespace),
  };
});

vi.mock('next-intl', async () => {
  const { createTestTranslatorForLocale } = await import('@/test/utils/message-resolver');
  return {
    NextIntlClientProvider: () => null,
    useTranslations: (namespace: string) =>
      createTestTranslatorForLocale(localeState.current)(namespace),
  };
});

vi.mock('next/font/google', () => ({
  Inter: () => ({ variable: '--font-inter' }),
  JetBrains_Mono: () => ({ variable: '--font-jetbrains-mono' }),
}));

vi.mock('@/app/globals.css', () => ({}));
vi.mock('@/lib/auth/session', () => ({
  getSession: async () => null,
  updateSession: async () => null,
}));
vi.mock('@/modules/core/components/demo-banner', () => ({ DemoBanner: () => null }));
vi.mock('@/modules/core/components/skip-to-content', () => ({ SkipToContent: () => null }));
vi.mock('@/modules/core/theme-provider', () => ({ ThemeProvider: () => null }));
vi.mock('@/modules/core/ui/toaster', () => ({ Toaster: () => null }));
vi.mock('@/modules/auth/context/auth-context', () => ({ AuthProvider: () => null }));

import * as RootLayout from '@/app/layout';
import manifest from '@/app/manifest';
import { APP_THEME_COLORS, APP_VIEWPORT } from '@/lib/app-metadata';

describe('root metadata', () => {
  beforeEach(() => {
    localeState.current = 'en';
  });

  it('preserves the English title, template, description, and manifest link', async () => {
    await expect(RootLayout.generateMetadata()).resolves.toEqual({
      title: {
        default: 'FastFood Operations',
        template: '%s | FastFood Operations',
      },
      description: 'Internal operations dashboard for orders, kitchen, and inventory.',
      manifest: '/manifest.webmanifest',
      appleWebApp: {
        capable: true,
        statusBarStyle: 'default',
        title: 'FastFood Ops',
      },
    });
  });

  it('localizes root metadata for Spanish', async () => {
    localeState.current = 'es';

    await expect(RootLayout.generateMetadata()).resolves.toEqual({
      title: {
        default: 'FastFood Operaciones',
        template: '%s | FastFood Operaciones',
      },
      description: 'Panel interno de operaciones para pedidos, cocina e inventario.',
      manifest: '/manifest.webmanifest',
      appleWebApp: {
        capable: true,
        statusBarStyle: 'default',
        title: 'FastFood Operaciones',
      },
    });
  });

  it('exports the shared viewport theme colors', () => {
    expect(RootLayout.viewport).toBe(APP_VIEWPORT);
    expect(APP_VIEWPORT.themeColor).toEqual([
      { media: '(prefers-color-scheme: light)', color: APP_THEME_COLORS.light },
      { media: '(prefers-color-scheme: dark)', color: APP_THEME_COLORS.dark },
    ]);
  });
});

describe('web app manifest route', () => {
  beforeEach(() => {
    localeState.current = 'en';
  });

  it('serves the app-owned manifest with existing icons, matching theme, and localized copy', async () => {
    const english = await manifest();

    expect(english).toMatchObject({
      name: 'FastFood Operations',
      short_name: 'FastFood',
      description: 'Internal operations dashboard for orders, kitchen, and inventory.',
      start_url: '/',
      display: 'standalone',
      background_color: APP_THEME_COLORS.light,
      theme_color: APP_THEME_COLORS.light,
      lang: 'en',
      dir: 'ltr',
    });
    expect(english.icons?.map((icon) => icon.src)).toEqual([
      '/favicon.ico',
      '/icon.svg',
      '/apple-icon.png',
    ]);
    for (const icon of english.icons ?? []) {
      expect(existsSync(`app/${icon.src.slice(1)}`), icon.src).toBe(true);
    }

    localeState.current = 'es';
    const spanish = await manifest();

    expect(spanish.name).toBe('FastFood Operaciones');
    expect(spanish.description).toBe(
      'Panel interno de operaciones para pedidos, cocina e inventario.'
    );
    expect(spanish.lang).toBe('es');
  });
});
