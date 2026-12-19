import { test, expect } from '@playwright/test';

test.describe('Dashboard Visual Regression', () => {
  // Authenticated dashboard screenshots need the seeded database, same as the
  // staff operations journey. Run with E2E_DB_URL against a seeded server.
  test.skip(!process.env.E2E_DB_URL, 'Requires seeded database (E2E_DB_URL)');

  test.beforeEach(async ({ page }) => {
    await page.clock.setFixedTime('2026-01-15T15:00:00.000Z');
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto('/dashboard');
    await expect(
      page.getByRole('heading', { name: "Today's queue" }).filter({ visible: true }).first()
    ).toBeVisible({ timeout: 10000 });
  });

  test('dashboard pages match baselines', async ({ page }) => {
    await page.waitForSelector('main', { timeout: 10000 });
    await expect(page.locator('main')).toHaveScreenshot('dashboard-overview.png');

    await page.getByRole('button', { name: 'Collapse sidebar' }).click();
    await page.waitForTimeout(300);
    await expect(page.locator('main')).toHaveScreenshot('dashboard-overview-collapsed.png');
    await page.getByRole('button', { name: 'Expand sidebar' }).click();
    await page.waitForTimeout(300);

    await page.goto('/dashboard/orders');
    await page.waitForSelector('main', { timeout: 10000 });
    await expect(page.locator('main')).toHaveScreenshot('dashboard-orders.png');

    for (const [path, name] of [
      ['/dashboard/inventory', 'inventory-page.png'],
      ['/dashboard/products', 'products-page.png'],
      ['/dashboard/customers', 'customers-page.png'],
      ['/dashboard/staff', 'staff-page.png'],
      ['/dashboard/reports', 'reports-page.png'],
    ] as const) {
      await page.goto(path);
      await page.waitForSelector('main', { timeout: 10000 });
      if (path === '/dashboard/inventory') {
        await expect(page.getByRole('searchbox', { name: 'Search ingredients...' })).toBeVisible({
          timeout: 10000,
        });
      }
      if (path === '/dashboard/reports') {
        await expect(page.getByRole('button', { name: '30 Days' })).toBeVisible({
          timeout: 10000,
        });
        await expect(page.getByText('Period summary')).toBeVisible({ timeout: 10000 });
        await expect(page.getByText('Projected next 30 days')).toBeVisible({ timeout: 10000 });
      }
      await expect(page.locator('main')).toHaveScreenshot(name);
    }

    await page.goto('/dashboard/customers');
    await page
      .getByRole('searchbox', { name: 'Search name, phone, address, or notes...' })
      .fill('No matching customer 9');
    await expect(page.getByText('No results.')).toBeVisible();
    await expect(page.locator('main')).toHaveScreenshot('customers-empty.png');
    await page.getByRole('button', { name: 'Clear search' }).click();
    await page.getByRole('link', { name: 'Jane Smith', exact: true }).click();
    await page.waitForURL('**/dashboard/customers/*', { timeout: 10000 });
    await expect(page.getByRole('heading', { name: 'Jane Smith' })).toBeVisible();
    await expect(page.locator('main')).toHaveScreenshot('customer-detail.png');

    await page.goto('/dashboard/orders/history');
    await expect(page.getByRole('heading', { name: 'Order history' })).toBeVisible({
      timeout: 10000,
    });
    await expect(page.getByRole('heading', { name: 'Driver earnings' })).toBeVisible();
    await expect(page.locator('main')).toHaveScreenshot('order-history-page.png');
  });

  test('order intake and order details match baselines', async ({ page }) => {
    await page.goto('/dashboard/orders/new');
    await page.waitForSelector('main', { timeout: 10000 });
    await expect(page.getByRole('heading', { name: 'New order' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Add item' })).toBeVisible();
    await expect(page.locator('main')).toHaveScreenshot('order-intake.png');

    await page.goto('/dashboard/orders');
    await page.waitForSelector('main', { timeout: 10000 });
    await expect(page.getByRole('heading', { name: 'Orders' })).toBeVisible();
    await page.getByRole('button', { name: 'List view' }).click();
    await expect(page.locator('main')).toHaveScreenshot('dashboard-orders-list.png');
    await page.getByRole('button', { name: 'Grid view' }).click();
    await page
      .getByRole('button', { name: /Order actions for/ })
      .first()
      .click();
    await page.getByRole('menuitem', { name: 'View Details' }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await expect(dialog).toHaveScreenshot('order-details-dialog.png');

    await page.goto('/dashboard/orders?date=2020-01-01');
    await expect(page.getByText('No orders for this day.').first()).toBeVisible({
      timeout: 10000,
    });
    await expect(page.locator('main')).toHaveScreenshot('dashboard-orders-empty.png');
  });

  test('dashboard responsive design', async ({ page }) => {
    await page.setViewportSize({ width: 768, height: 1024 });
    await page.waitForSelector('main', { timeout: 10000 });
    await expect(page.locator('main')).toHaveScreenshot('dashboard-tablet.png');

    await page.goto('/dashboard/orders');
    await expect(page.getByRole('heading', { name: 'Orders' })).toBeVisible({
      timeout: 10000,
    });
    await expect(page.locator('main')).toHaveScreenshot('dashboard-orders-tablet.png');

    await page.goto('/dashboard');
    await page.setViewportSize({ width: 375, height: 667 });
    await page.waitForSelector('main', { timeout: 10000 });
    await expect(page.locator('main')).toHaveScreenshot('dashboard-mobile.png');

    await page.goto('/dashboard/orders');
    await expect(page.getByRole('heading', { name: 'Orders' })).toBeVisible({
      timeout: 10000,
    });
    await expect(page.locator('main')).toHaveScreenshot('dashboard-orders-mobile.png');

    await page
      .getByRole('button', { name: /Order actions for/ })
      .first()
      .click();
    await page.getByRole('menuitem', { name: 'View Details' }).click();
    const mobileDialog = page.getByRole('dialog');
    await expect(mobileDialog).toBeVisible();
    await expect(mobileDialog).toHaveScreenshot('order-details-dialog-mobile.png');
    await page.keyboard.press('Escape');
    await expect(mobileDialog).toHaveCount(0);

    await page.goto('/dashboard/orders/new');
    await expect(page.getByRole('heading', { name: 'New order' })).toBeVisible();
    await expect(page.locator('main')).toHaveScreenshot('order-intake-mobile.png');

    for (const [path, name] of [
      ['/dashboard/inventory', 'inventory-mobile.png'],
      ['/dashboard/products', 'products-mobile.png'],
      ['/dashboard/customers', 'customers-mobile.png'],
      ['/dashboard/staff', 'staff-mobile.png'],
      ['/dashboard/reports', 'reports-page-mobile.png'],
    ] as const) {
      await page.goto(path);
      await page.waitForSelector('main', { timeout: 10000 });
      if (path === '/dashboard/inventory') {
        await expect(page.getByRole('searchbox', { name: 'Search ingredients...' })).toBeVisible({
          timeout: 10000,
        });
      }
      if (path === '/dashboard/reports') {
        await expect(page.getByRole('button', { name: '30 Days' })).toBeVisible({
          timeout: 10000,
        });
        await expect(page.getByText('Period summary')).toBeVisible({ timeout: 10000 });
        await expect(page.getByText('Projected next 30 days')).toBeVisible({ timeout: 10000 });
      }
      await expect(page.locator('main')).toHaveScreenshot(name);
    }

    await page.goto('/dashboard/customers');
    await page
      .getByRole('searchbox', { name: 'Search name, phone, address, or notes...' })
      .fill('No matching customer 9');
    await expect(page.getByText('No results.')).toBeVisible();
    await expect(page.locator('main')).toHaveScreenshot('customers-empty-mobile.png');

    await page.goto('/dashboard/orders/history');
    await expect(page.getByRole('heading', { name: 'Order history' })).toBeVisible({
      timeout: 10000,
    });
    await expect(page.locator('main')).toHaveScreenshot('order-history-mobile.png');
  });
});
