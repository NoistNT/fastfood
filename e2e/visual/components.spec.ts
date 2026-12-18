import { test, expect } from '@playwright/test';

test.describe('Login Visual Regression', () => {
  // The visual project ships an admin storage state; the login page baseline
  // must render logged out.
  test.use({ storageState: { cookies: [], origins: [] } });

  test('login page matches baseline', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto('/login');
    await page.waitForLoadState('domcontentloaded');

    await expect(page.locator('main')).toHaveScreenshot('login-page.png');
  });
});

test.describe('Component Visual Regression', () => {
  // /components-test is behind the operations sign-in, so screenshots need the
  // seeded database. Run with E2E_DB_URL against a seeded server.
  test.skip(!process.env.E2E_DB_URL, 'Requires seeded database (E2E_DB_URL)');

  test('loading skeletons fixture matches baselines', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto('/components-test?fixture=skeletons');
    await page.waitForLoadState('domcontentloaded');
    await expect(page.getByRole('heading', { name: 'Loading skeletons fixture' })).toBeVisible();
    await expect(page.locator('main')).toHaveScreenshot('components-skeletons.png');

    await page.setViewportSize({ width: 375, height: 667 });
    await page.reload();
    await page.waitForLoadState('domcontentloaded');
    await expect(page.locator('main')).toHaveScreenshot('components-skeletons-mobile.png');
  });

  test('responsive design - tablet and mobile', async ({ page }) => {
    await page.setViewportSize({ width: 768, height: 1024 });
    await page.goto('/components-test');
    await page.waitForLoadState('domcontentloaded');
    await expect(page.locator('main')).toHaveScreenshot('components-tablet.png');

    await page.setViewportSize({ width: 375, height: 667 });
    await page.reload();
    await page.waitForLoadState('domcontentloaded');
    await expect(page.locator('main')).toHaveScreenshot('components-mobile.png');
  });
});
