// Kept as a client island for the Escape-blur and programmatic focus handlers;
// a server anchor would drop that keyboard behavior.
'use client';

import type { MouseEvent } from 'react';

import { useTranslations } from 'next-intl';

export function SkipToContent() {
  const t = useTranslations('Components');

  const handleClick = (event: MouseEvent<HTMLAnchorElement>) => {
    const target = document.getElementById('main-content');
    if (!target) return;
    event.preventDefault();
    target.focus({ preventScroll: true });
    target.scrollIntoView?.({ block: 'start' });
  };

  return (
    <a
      href="#main-content"
      className="skip-to-content"
      onClick={handleClick}
      onKeyDown={(e) => {
        // Allow escape to close the skip link
        if (e.key === 'Escape') {
          (e.target as HTMLElement).blur();
        }
      }}
    >
      {t('skipToContent')}
    </a>
  );
}
