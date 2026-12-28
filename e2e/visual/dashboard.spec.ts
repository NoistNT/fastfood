import { test, expect, type Page } from '@playwright/test';

import { isE2EDatabaseEnabled, VISUAL_FIXED_NOW } from '@/e2e/environment';
import { closeLayerWithEscape } from '@/e2e/helpers/dialogs';
import { msg, msgRegex } from '@/e2e/helpers/i18n';
import {
  appFrame,
  baselineFor,
  gotoVisualRoute,
  visualRoutes,
  waitForRouteReady,
} from '@/e2e/helpers/visual';

const managementRoutes = [
  visualRoutes.inventory,
  visualRoutes.products,
  visualRoutes.customers,
  visualRoutes.staff,
  visualRoutes.reports,
] as const;

async function openFirstOrderDetails(page: Page) {
  await page
    .getByRole('button', { name: msgRegex('Features.dashboard.orders.orderActionsFor') })
    .first()
    .click();
  await page
    .getByRole('menuitem', { name: msg('Features.dashboard.table.row.viewDetails') })
    .click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  return dialog;
}

test.describe('Dashboard Visual Regression', () => {
  // Authenticated dashboard screenshots need the seeded database, same as the
  // staff operations journey. Run with E2E_DB_URL against a seeded server.
  test.skip(!isE2EDatabaseEnabled('explicit'), 'Requires seeded database (E2E_DB_URL)');

  test.beforeEach(async ({ page }) => {
    await page.clock.setFixedTime(VISUAL_FIXED_NOW);
    await page.setViewportSize({ width: 1280, height: 720 });
    await gotoVisualRoute(page, visualRoutes.dashboard);
  });

  test('dashboard pages match baselines', async ({ page }) => {
    await expect(appFrame(page)).toHaveScreenshot(baselineFor(visualRoutes.dashboard, 'desktop'));

    await page.getByRole('button', { name: msg('Components.sidebar.collapseSidebar') }).click();
    await page.waitForTimeout(300);
    await expect(appFrame(page)).toHaveScreenshot('dashboard-overview-collapsed.png');
    await page.getByRole('button', { name: msg('Components.sidebar.expandSidebar') }).click();
    await page.waitForTimeout(300);

    await gotoVisualRoute(page, visualRoutes.orders);
    await expect(appFrame(page)).toHaveScreenshot(baselineFor(visualRoutes.orders, 'desktop'));

    for (const route of managementRoutes) {
      await gotoVisualRoute(page, route);
      await expect(appFrame(page)).toHaveScreenshot(baselineFor(route, 'desktop'));
    }

    await gotoVisualRoute(page, visualRoutes.customers);
    await page
      .getByRole('searchbox', { name: msg('Features.dashboard.customers.search.placeholder') })
      .fill('No matching customer 9');
    await expect(page.getByText(msg('Features.dashboard.customers.noResults'))).toBeVisible();
    await expect(appFrame(page)).toHaveScreenshot('customers-empty.png');
    await page
      .getByRole('button', { name: msg('Features.dashboard.customers.search.clear') })
      .click();
    await page.getByRole('link', { name: 'Jane Smith', exact: true }).click();
    await page.waitForURL('**/dashboard/customers/*', { timeout: 10000 });
    await expect(page.getByRole('heading', { name: 'Jane Smith' })).toBeVisible();
    await expect(appFrame(page)).toHaveScreenshot('customer-detail.png');

    await gotoVisualRoute(page, visualRoutes.orderHistory);
    await expect(appFrame(page)).toHaveScreenshot(
      baselineFor(visualRoutes.orderHistory, 'desktop')
    );
  });

  test('order intake and order details match baselines', async ({ page }) => {
    await gotoVisualRoute(page, visualRoutes.orderIntake);
    await expect(appFrame(page)).toHaveScreenshot(baselineFor(visualRoutes.orderIntake, 'desktop'));

    await gotoVisualRoute(page, visualRoutes.orders);
    await page.getByRole('button', { name: msg('Features.dashboard.orders.viewList') }).click();
    await expect(appFrame(page)).toHaveScreenshot('dashboard-orders-list.png');
    await page.getByRole('button', { name: msg('Features.dashboard.orders.viewGrid') }).click();
    const dialog = await openFirstOrderDetails(page);
    await expect(dialog).toHaveScreenshot('order-details-dialog.png');

    await page.goto(`${visualRoutes.orders.path}?date=2020-01-01`);
    await expect(page.getByText(msg('Features.dashboard.orders.noOrdersDay')).first()).toBeVisible({
      timeout: 10000,
    });
    await expect(appFrame(page)).toHaveScreenshot('dashboard-orders-empty.png');
  });

  test('order details mobile and narrow viewports match baselines', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await gotoVisualRoute(page, visualRoutes.orders);
    const dialog = await openFirstOrderDetails(page);
    await expect(dialog).toHaveScreenshot('order-details-dialog-390.png');
    await page.setViewportSize({ width: 320, height: 640 });
    await expect(dialog).toHaveScreenshot('order-details-dialog-320.png');
  });

  test('dashboard responsive design', async ({ page }) => {
    await page.setViewportSize({ width: 768, height: 1024 });
    await waitForRouteReady(page, visualRoutes.dashboard);
    await expect(appFrame(page)).toHaveScreenshot(baselineFor(visualRoutes.dashboard, 'tablet'));

    await gotoVisualRoute(page, visualRoutes.orders);
    await expect(appFrame(page)).toHaveScreenshot(baselineFor(visualRoutes.orders, 'tablet'));

    await gotoVisualRoute(page, visualRoutes.products);
    await expect(appFrame(page)).toHaveScreenshot(baselineFor(visualRoutes.products, 'tablet'));

    await gotoVisualRoute(page, visualRoutes.dashboard);
    await page.setViewportSize({ width: 375, height: 667 });
    await waitForRouteReady(page, visualRoutes.dashboard);
    await expect(appFrame(page)).toHaveScreenshot(baselineFor(visualRoutes.dashboard, 'mobile'));

    await gotoVisualRoute(page, visualRoutes.orders);
    await expect(appFrame(page)).toHaveScreenshot(baselineFor(visualRoutes.orders, 'mobile'));

    const mobileDialog = await openFirstOrderDetails(page);
    await expect(mobileDialog).toHaveScreenshot('order-details-dialog-mobile.png');
    await closeLayerWithEscape(page, mobileDialog);

    await gotoVisualRoute(page, visualRoutes.orderIntake);
    await expect(appFrame(page)).toHaveScreenshot(baselineFor(visualRoutes.orderIntake, 'mobile'));

    for (const route of managementRoutes) {
      await gotoVisualRoute(page, route);
      await expect(appFrame(page)).toHaveScreenshot(baselineFor(route, 'mobile'));
    }

    await gotoVisualRoute(page, visualRoutes.customers);
    await page
      .getByRole('searchbox', { name: msg('Features.dashboard.customers.search.placeholder') })
      .fill('No matching customer 9');
    await expect(page.getByText(msg('Features.dashboard.customers.noResults'))).toBeVisible();
    await expect(appFrame(page)).toHaveScreenshot('customers-empty-mobile.png');

    await gotoVisualRoute(page, visualRoutes.orderHistory);
    await expect(appFrame(page)).toHaveScreenshot(baselineFor(visualRoutes.orderHistory, 'mobile'));
  });

  test('products mobile catalog and sheets match baselines', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await gotoVisualRoute(page, visualRoutes.products);

    const firstCard = page.getByRole('article').first();
    await firstCard.getByRole('button', { expanded: false }).click();
    await expect(appFrame(page)).toHaveScreenshot('products-mobile-expanded.png');

    await firstCard
      .getByRole('button', { name: msg('Features.dashboard.products.editProduct') })
      .click();
    const sheet = page.getByRole('dialog');
    await expect(sheet).toBeVisible();
    await expect(sheet).toHaveScreenshot('products-mobile-edit-sheet.png');

    await sheet
      .getByRole('button', { name: msg('Features.dashboard.products.form.editIngredients') })
      .click();
    const pickerSheet = page.getByRole('dialog');
    await expect(pickerSheet).toBeVisible();
    await expect(pickerSheet).toHaveScreenshot('products-mobile-ingredients-picker.png');
  });
});

test.describe('Order details dark visual regression', () => {
  test.skip(!isE2EDatabaseEnabled('explicit'), 'Requires seeded database (E2E_DB_URL)');
  test.use({ colorScheme: 'dark' });

  test('order details dialog matches dark baseline', async ({ page }) => {
    await page.clock.setFixedTime(VISUAL_FIXED_NOW);
    await page.setViewportSize({ width: 1280, height: 720 });
    await gotoVisualRoute(page, visualRoutes.orders);
    await expect(page.locator('html')).toHaveClass(/dark/);
    const dialog = await openFirstOrderDetails(page);
    await expect(dialog).toHaveScreenshot('order-details-dialog-dark.png');
  });
});
