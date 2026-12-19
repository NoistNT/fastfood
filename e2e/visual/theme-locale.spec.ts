import { test, expect } from '@playwright/test';

import { isE2EDatabaseEnabled, VISUAL_FIXED_NOW } from '@/e2e/environment';
import { msg } from '@/e2e/helpers/i18n';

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
    await page.goto('/login');
    await page.waitForLoadState('domcontentloaded');
    await expect(page.locator('[data-app-scroll]')).toBeVisible();

    await expect(page.locator('[data-app-scroll]')).toHaveScreenshot('login-page-dark-es.png');
  });
});

test.describe('Dark theme + Spanish locale dashboard visual regression', () => {
  test.skip(!isE2EDatabaseEnabled('explicit'), 'Requires seeded database (E2E_DB_URL)');
  test.use({ colorScheme: 'dark', locale: 'es-ES' });

  test('core dashboard surfaces match dark Spanish baselines', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 });

    const capture = async (path: string, name: string, ready?: string) => {
      await page.goto(path);
      await page.waitForSelector('main', { timeout: 10000 });
      await expect(page.locator('html')).toHaveClass(/dark/);
      if (ready) {
        await expect(page.getByText(ready).first()).toBeVisible({ timeout: 10000 });
      }
      await page.waitForLoadState('networkidle');
      await expect(page.locator('[data-app-scroll]')).toHaveScreenshot(name);
    };

    await capture('/dashboard', 'dark-es-dashboard-overview.png');
    await capture('/dashboard/orders', 'dark-es-dashboard-orders.png');
    await capture('/dashboard/orders/new', 'dark-es-order-intake.png');
    await capture(
      '/dashboard/reports',
      'dark-es-reports.png',
      msg('Features.dashboard.reports.forecast.title', undefined, 'es')
    );
    await capture('/dashboard/inventory', 'dark-es-inventory.png');
  });
});
