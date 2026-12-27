import { getTranslations } from 'next-intl/server';

/**
 * Thin demo-environment strip. Rendered only when NEXT_PUBLIC_DEMO_MODE is
 * set (showcase deployments); forks without the flag render nothing — no
 * client JavaScript involved. Text comes from locale keys so it follows the
 * visitor's language.
 */
export async function DemoBanner() {
  if (process.env.NEXT_PUBLIC_DEMO_MODE !== 'true') return null;

  const t = await getTranslations('Components');
  return (
    <div
      role="note"
      aria-label={t('demoBanner.title')}
      className="border-b border-info/20 bg-info/10 px-4 py-1.5 text-center dark:border-info/25 dark:bg-info/15"
    >
      <p className="flex flex-wrap items-center justify-center gap-x-2 gap-y-0.5 text-xs text-muted-foreground">
        <span className="inline-flex h-5 shrink-0 items-center gap-1.5 rounded-sm border border-info/30 bg-card px-1.5 font-semibold text-info dark:border-info/35">
          <span
            aria-hidden="true"
            className="size-1.5 rounded-full bg-info"
          />
          {t('demoBanner.title')}
        </span>
        <span>{t('demoBanner.description')}</span>
      </p>
    </div>
  );
}
