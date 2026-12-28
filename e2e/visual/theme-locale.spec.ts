import { test, expect } from '@playwright/test';

import { isE2EDatabaseEnabled, VISUAL_FIXED_NOW } from '@/e2e/environment';
import {
  appFrame,
  baselineFor,
  darkThemeVisualRoutes,
  gotoVisualRoute,
  visualRoutes,
} from '@/e2e/helpers/visual';

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(VISUAL_FIXED_NOW);
});

test.describe('Dark theme + Spanish locale visual regression', () => {
  test.use({
    storageState: { cookies: [], origins: [] },
    colorScheme: 'dark',
    locale: 'es-ES',
  });

  test('login page matches dark Spanish baseline', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await gotoVisualRoute(page, visualRoutes.login, 'es');

    await expect(appFrame(page)).toHaveScreenshot(baselineFor(visualRoutes.login, 'desktop', 'es'));
  });
});

test.describe('Dark theme + Spanish locale dashboard visual regression', () => {
  test.skip(!isE2EDatabaseEnabled('explicit'), 'Requires seeded database (E2E_DB_URL)');
  test.use({ colorScheme: 'dark', locale: 'es-ES' });

  test('core dashboard surfaces match dark Spanish baselines', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 });

    for (const route of darkThemeVisualRoutes) {
      await gotoVisualRoute(page, route, 'es');
      await expect(page.locator('html')).toHaveClass(/dark/);
      await page.waitForLoadState('networkidle');
      await expect(appFrame(page)).toHaveScreenshot(baselineFor(route, 'desktop', 'es'));
    }
  });

  test('products mobile catalog matches its dark Spanish baseline', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 667 });
    await gotoVisualRoute(page, visualRoutes.products, 'es');
    await expect(page.locator('html')).toHaveClass(/dark/);
    await page.waitForLoadState('networkidle');
    await expect(appFrame(page)).toHaveScreenshot(
      baselineFor(visualRoutes.products, 'mobile', 'es')
    );
  });
});
