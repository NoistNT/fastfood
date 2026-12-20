import type { MetadataRoute } from 'next';

import { getLocale, getTranslations } from 'next-intl/server';

import { buildManifest } from '@/lib/app-metadata';

export const dynamic = 'force-dynamic';

export default async function manifest(): Promise<MetadataRoute.Manifest> {
  const [t, locale] = await Promise.all([getTranslations('Metadata.manifest'), getLocale()]);

  return buildManifest(
    {
      name: t('name'),
      shortName: t('shortName'),
      description: t('description'),
    },
    locale
  );
}
