import { test, expect } from '@playwright/test';

import { isE2EDatabaseEnabled, VISUAL_FIXED_NOW } from '@/e2e/environment';
import { closeLayerWithEscape } from '@/e2e/helpers/dialogs';
import { msg, msgRegex } from '@/e2e/helpers/i18n';

test.describe('Dashboard Visual Regression', () => {
  // Authenticated dashboard screenshots need the seeded database, same as the
  // staff operations journey. Run with E2E_DB_URL against a seeded server.
  test.skip(!isE2EDatabaseEnabled('explicit'), 'Requires seeded database (E2E_DB_URL)');

  test.beforeEach(async ({ page }) => {
    await page.clock.setFixedTime(VISUAL_FIXED_NOW);
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto('/dashboard');
    await expect(
      page
        .getByRole('heading', { name: msg('Features.dashboard.overview.queue.title') })
        .filter({ visible: true })
        .first()
    ).toBeVisible({ timeout: 10000 });
  });

  test('dashboard pages match baselines', async ({ page }) => {
    await page.waitForSelector('main', { timeout: 10000 });
    await expect(page.locator('[data-app-scroll]')).toHaveScreenshot('dashboard-overview.png');

    await page.getByRole('button', { name: msg('Components.sidebar.collapseSidebar') }).click();
    await page.waitForTimeout(300);
    await expect(page.locator('[data-app-scroll]')).toHaveScreenshot(
      'dashboard-overview-collapsed.png'
    );
    await page.getByRole('button', { name: msg('Components.sidebar.expandSidebar') }).click();
    await page.waitForTimeout(300);

    await page.goto('/dashboard/orders');
    await page.waitForSelector('main', { timeout: 10000 });
    await expect(page.locator('[data-app-scroll]')).toHaveScreenshot('dashboard-orders.png');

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
        await expect(
          page.getByRole('searchbox', {
            name: msg('Features.dashboard.inventory.inventoryTable.search'),
          })
        ).toBeVisible({
          timeout: 10000,
        });
      }
      if (path === '/dashboard/reports') {
        await expect(
          page.getByRole('button', {
            name: msg('Features.dashboard.reports.revenueChart.periods.30d'),
          })
        ).toBeVisible({
          timeout: 10000,
        });
        await expect(page.getByText(msg('Features.dashboard.reports.summary.title'))).toBeVisible({
          timeout: 10000,
        });
        await expect(
          page.getByText(msg('Features.dashboard.reports.forecast.projected'))
        ).toBeVisible({ timeout: 10000 });
      }
      await expect(page.locator('[data-app-scroll]')).toHaveScreenshot(name);
    }

    await page.goto('/dashboard/customers');
    await page
      .getByRole('searchbox', { name: msg('Features.dashboard.customers.search.placeholder') })
      .fill('No matching customer 9');
    await expect(page.getByText(msg('Features.dashboard.customers.noResults'))).toBeVisible();
    await expect(page.locator('[data-app-scroll]')).toHaveScreenshot('customers-empty.png');
    await page
      .getByRole('button', { name: msg('Features.dashboard.customers.search.clear') })
      .click();
    await page.getByRole('link', { name: 'Jane Smith', exact: true }).click();
    await page.waitForURL('**/dashboard/customers/*', { timeout: 10000 });
    await expect(page.getByRole('heading', { name: 'Jane Smith' })).toBeVisible();
    await expect(page.locator('[data-app-scroll]')).toHaveScreenshot('customer-detail.png');

    await page.goto('/dashboard/orders/history');
    await expect(
      page.getByRole('heading', { name: msg('Features.dashboard.orderHistory.title') })
    ).toBeVisible({
      timeout: 10000,
    });
    await expect(
      page.getByRole('heading', { name: msg('Features.dashboard.orderHistory.payoutTitle') })
    ).toBeVisible();
    await expect(page.locator('[data-app-scroll]')).toHaveScreenshot('order-history-page.png');
  });

  test('order intake and order details match baselines', async ({ page }) => {
    await page.goto('/dashboard/orders/new');
    await page.waitForSelector('main', { timeout: 10000 });
    await expect(
      page.getByRole('heading', { name: msg('Features.dashboard.intake.title') })
    ).toBeVisible();
    await expect(
      page.getByRole('button', { name: msg('Features.dashboard.intake.addItem') })
    ).toBeVisible();
    await expect(page.locator('[data-app-scroll]')).toHaveScreenshot('order-intake.png');

    await page.goto('/dashboard/orders');
    await page.waitForSelector('main', { timeout: 10000 });
    await expect(
      page.getByRole('heading', { name: msg('Features.dashboard.orders.title') })
    ).toBeVisible();
    await page.getByRole('button', { name: msg('Features.dashboard.orders.viewList') }).click();
    await expect(page.locator('[data-app-scroll]')).toHaveScreenshot('dashboard-orders-list.png');
    await page.getByRole('button', { name: msg('Features.dashboard.orders.viewGrid') }).click();
    await page
      .getByRole('button', { name: msgRegex('Features.dashboard.orders.orderActionsFor') })
      .first()
      .click();
    await page
      .getByRole('menuitem', { name: msg('Features.dashboard.table.row.viewDetails') })
      .click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await expect(dialog).toHaveScreenshot('order-details-dialog.png');

    await page.goto('/dashboard/orders?date=2020-01-01');
    await expect(page.getByText(msg('Features.dashboard.orders.noOrdersDay')).first()).toBeVisible({
      timeout: 10000,
    });
    await expect(page.locator('[data-app-scroll]')).toHaveScreenshot('dashboard-orders-empty.png');
  });

  test('dashboard responsive design', async ({ page }) => {
    await page.setViewportSize({ width: 768, height: 1024 });
    await page.waitForSelector('main', { timeout: 10000 });
    await expect(page.locator('[data-app-scroll]')).toHaveScreenshot('dashboard-tablet.png');

    await page.goto('/dashboard/orders');
    await expect(
      page.getByRole('heading', { name: msg('Features.dashboard.orders.title') })
    ).toBeVisible({
      timeout: 10000,
    });
    await expect(page.locator('[data-app-scroll]')).toHaveScreenshot('dashboard-orders-tablet.png');

    await page.goto('/dashboard');
    await page.setViewportSize({ width: 375, height: 667 });
    await page.waitForSelector('main', { timeout: 10000 });
    await expect(page.locator('[data-app-scroll]')).toHaveScreenshot('dashboard-mobile.png');

    await page.goto('/dashboard/orders');
    await expect(
      page.getByRole('heading', { name: msg('Features.dashboard.orders.title') })
    ).toBeVisible({
      timeout: 10000,
    });
    await expect(page.locator('[data-app-scroll]')).toHaveScreenshot('dashboard-orders-mobile.png');

    await page
      .getByRole('button', { name: msgRegex('Features.dashboard.orders.orderActionsFor') })
      .first()
      .click();
    await page
      .getByRole('menuitem', { name: msg('Features.dashboard.table.row.viewDetails') })
      .click();
    const mobileDialog = page.getByRole('dialog');
    await expect(mobileDialog).toBeVisible();
    await expect(mobileDialog).toHaveScreenshot('order-details-dialog-mobile.png');
    await closeLayerWithEscape(page, mobileDialog);

    await page.goto('/dashboard/orders/new');
    await expect(
      page.getByRole('heading', { name: msg('Features.dashboard.intake.title') })
    ).toBeVisible();
    await expect(page.locator('[data-app-scroll]')).toHaveScreenshot('order-intake-mobile.png');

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
        await expect(
          page.getByRole('searchbox', {
            name: msg('Features.dashboard.inventory.inventoryTable.search'),
          })
        ).toBeVisible({
          timeout: 10000,
        });
      }
      if (path === '/dashboard/reports') {
        await expect(
          page.getByRole('button', {
            name: msg('Features.dashboard.reports.revenueChart.periods.30d'),
          })
        ).toBeVisible({
          timeout: 10000,
        });
        await expect(page.getByText(msg('Features.dashboard.reports.summary.title'))).toBeVisible({
          timeout: 10000,
        });
        await expect(
          page.getByText(msg('Features.dashboard.reports.forecast.projected'))
        ).toBeVisible({ timeout: 10000 });
      }
      await expect(page.locator('[data-app-scroll]')).toHaveScreenshot(name);
    }

    await page.goto('/dashboard/customers');
    await page
      .getByRole('searchbox', { name: msg('Features.dashboard.customers.search.placeholder') })
      .fill('No matching customer 9');
    await expect(page.getByText(msg('Features.dashboard.customers.noResults'))).toBeVisible();
    await expect(page.locator('[data-app-scroll]')).toHaveScreenshot('customers-empty-mobile.png');

    await page.goto('/dashboard/orders/history');
    await expect(
      page.getByRole('heading', { name: msg('Features.dashboard.orderHistory.title') })
    ).toBeVisible({
      timeout: 10000,
    });
    await expect(page.locator('[data-app-scroll]')).toHaveScreenshot('order-history-mobile.png');
  });
});
