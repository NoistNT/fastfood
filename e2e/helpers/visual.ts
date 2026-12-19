import type { Page } from '@playwright/test';

/**
 * Root scroll frame below the demo banner. Page baselines capture this frame
 * instead of `<main>` so screenshots keep full-shell geometry (sidebar,
 * header, content) now that `<main>` wraps only per-route content.
 */
export function appFrame(page: Page) {
  return page.locator('[data-app-scroll]');
}
