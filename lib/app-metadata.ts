import type { Metadata, MetadataRoute, Viewport } from 'next';

import { getTranslations } from 'next-intl/server';

export const APP_THEME_COLORS = {
  light: '#f2eee9',
  dark: '#141210',
} as const;

export const APP_VIEWPORT: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: APP_THEME_COLORS.light },
    { media: '(prefers-color-scheme: dark)', color: APP_THEME_COLORS.dark },
  ],
};

export const APP_MANIFEST_ICONS: NonNullable<MetadataRoute.Manifest['icons']> = [
  { src: '/favicon.ico', sizes: 'any', type: 'image/x-icon' },
  { src: '/icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
  { src: '/apple-icon.png', sizes: '180x180', type: 'image/png' },
];

export interface RootMetadataCopy {
  title: string;
  titleTemplate: string;
  description: string;
  appleWebAppTitle: string;
}

export function buildRootMetadata(copy: RootMetadataCopy): Metadata {
  return {
    title: {
      default: copy.title,
      template: copy.titleTemplate,
    },
    description: copy.description,
    manifest: '/manifest.webmanifest',
    appleWebApp: {
      capable: true,
      statusBarStyle: 'default',
      title: copy.appleWebAppTitle,
    },
  };
}

export async function getRootMetadata(): Promise<Metadata> {
  const t = await getTranslations('Metadata');

  return buildRootMetadata({
    title: t('title'),
    titleTemplate: t('titleTemplate'),
    description: t('description'),
    appleWebAppTitle: t('appleWebAppTitle'),
  });
}

export interface ManifestCopy {
  name: string;
  shortName: string;
  description: string;
}

export function buildManifest(copy: ManifestCopy, locale: string): MetadataRoute.Manifest {
  return {
    name: copy.name,
    short_name: copy.shortName,
    description: copy.description,
    start_url: '/',
    display: 'standalone',
    background_color: APP_THEME_COLORS.light,
    theme_color: APP_THEME_COLORS.light,
    orientation: 'portrait-primary',
    scope: '/',
    icons: APP_MANIFEST_ICONS,
    categories: ['food', 'restaurant', 'business'],
    lang: locale,
    dir: 'ltr',
  };
}
