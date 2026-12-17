import { test, expect } from '@playwright/test';

test.describe('Dashboard Visual Regression', () => {
  // Authenticated dashboard screenshots need the seeded database, same as the
  // staff operations journey. Run with E2E_DB_URL against a seeded server.
  test.skip(!process.env.E2E_DB_URL, 'Requires seeded database (E2E_DB_URL)');

  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto('/login');
    await page.getByLabel('Email').fill('john.doe@example.com');
    await page.getByLabel('Password', { exact: true }).fill('AdminDemo2026');
    await page.getByRole('button', { name: 'Sign In' }).click();
    await page.waitForURL('**/dashboard');
    await expect(page.getByText("Today's orders")).toBeVisible({ timeout: 10000 });
  });

  test('dashboard pages match baselines', async ({ page }) => {
    await page.waitForSelector('main', { timeout: 10000 });
    await expect(page.locator('main')).toHaveScreenshot('dashboard-overview.png');

    await page.goto('/dashboard/orders');
    await page.waitForSelector('main', { timeout: 10000 });
    await expect(page.locator('main')).toHaveScreenshot('dashboard-orders.png');

    for (const [path, name] of [
      ['/dashboard/inventory', 'inventory-page.png'],
      ['/dashboard/products', 'products-page.png'],
      ['/dashboard/customers', 'customers-page.png'],
      ['/dashboard/staff', 'staff-page.png'],
    ] as const) {
      await page.goto(path);
      await page.waitForSelector('main', { timeout: 10000 });
      if (path === '/dashboard/inventory') {
        await expect(page.getByRole('searchbox', { name: 'Search ingredients...' })).toBeVisible({
          timeout: 10000,
        });
      }
      await expect(page.locator('main')).toHaveScreenshot(name);
    }
  });

  test('dashboard responsive design', async ({ page }) => {
    await page.setViewportSize({ width: 768, height: 1024 });
    await page.waitForSelector('main', { timeout: 10000 });
    await expect(page.locator('main')).toHaveScreenshot('dashboard-tablet.png');

    await page.setViewportSize({ width: 375, height: 667 });
    await page.waitForSelector('main', { timeout: 10000 });
    await expect(page.locator('main')).toHaveScreenshot('dashboard-mobile.png');

    for (const [path, name] of [
      ['/dashboard/inventory', 'inventory-mobile.png'],
      ['/dashboard/products', 'products-mobile.png'],
      ['/dashboard/customers', 'customers-mobile.png'],
      ['/dashboard/staff', 'staff-mobile.png'],
    ] as const) {
      await page.goto(path);
      await page.waitForSelector('main', { timeout: 10000 });
      if (path === '/dashboard/inventory') {
        await expect(page.getByRole('searchbox', { name: 'Search ingredients...' })).toBeVisible({
          timeout: 10000,
        });
      }
      await expect(page.locator('main')).toHaveScreenshot(name);
    }
  });
});
