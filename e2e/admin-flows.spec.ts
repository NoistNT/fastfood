import { test, expect } from '@playwright/test';

import { msg, msgRegex } from '@/e2e/helpers/i18n';

test.describe('Admin operations flows', () => {
  // Requires a real (seeded) database, same as the staff journey. Skipped by
  // default in CI; set E2E_DB_URL to run against a seeded database.
  test.skip(
    (!!process.env.CI || !!process.env.PLAYWRIGHT_CI) && !process.env.E2E_DB_URL,
    'Requires database connectivity - skipped in CI'
  );

  test('admin filters orders on mobile and switches reports period with URL state', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 375, height: 667 });
    await page.goto('/login');
    await page.getByLabel(msg('Features.auth.login.emailLabel')).fill('john.doe@example.com');
    await page
      .getByLabel(msg('Features.auth.login.passwordLabel'), { exact: true })
      .fill('AdminDemo2026');
    await page
      .locator('form')
      .getByRole('button', { name: msg('Features.auth.login.submit') })
      .click();
    await page.waitForURL('**/dashboard', { timeout: 10000 });

    await page.goto('/dashboard/orders/history');
    await expect(
      page.getByRole('heading', { name: msg('Features.dashboard.orderHistory.title') })
    ).toBeVisible();

    const filtersButton = page.getByRole('button', {
      name: msgRegex('Features.dashboard.orderHistory.filters'),
    });
    await filtersButton.click();
    const sheet = page.getByRole('dialog');
    await expect(sheet).toBeVisible();
    await sheet
      .getByLabel(msg('Features.dashboard.orderHistory.statusFilter'))
      .selectOption('completed');
    await sheet.getByRole('button', { name: msg('Features.dashboard.orderHistory.apply') }).click();

    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(page.getByRole('listitem').filter({ hasText: 'Alice Johnson' })).toHaveCount(0);
    await expect(page.getByRole('listitem').filter({ hasText: 'Jane Smith' })).toHaveCount(1);
    await expect(filtersButton).toContainText('(1)');

    await page.goto('/dashboard/orders');
    await expect(
      page.getByRole('heading', { name: msg('Features.dashboard.orders.title') })
    ).toBeVisible();
    await page.getByRole('button', { name: msgRegex('Features.dashboard.orders.filters') }).click();
    const ordersSheet = page.getByRole('dialog');
    await expect(ordersSheet).toBeVisible();
    await ordersSheet
      .getByLabel(msg('Features.dashboard.orders.statusFilter'))
      .selectOption('completed');
    await expect(page).toHaveURL(/status=completed/);
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);

    await page.goto('/dashboard/reports?period=1w');
    await expect(
      page.getByRole('heading', { name: msg('Features.dashboard.reports.title') })
    ).toBeVisible();
    await expect(page.getByText(msg('Features.dashboard.reports.summary.title'))).toBeVisible();
    await expect(
      page.getByRole('button', { name: msg('Features.dashboard.reports.revenueChart.periods.1w') })
    ).toBeVisible();
    await expect(
      page.getByText(msg('Features.dashboard.reports.forecast.projected'))
    ).toBeVisible();

    await page
      .getByRole('button', { name: msg('Features.dashboard.reports.revenueChart.periods.1w') })
      .click();
    await page
      .getByRole('menuitem', { name: msg('Features.dashboard.reports.revenueChart.periods.30d') })
      .click();
    await expect(
      page.getByRole('button', { name: msg('Features.dashboard.reports.revenueChart.periods.30d') })
    ).toBeVisible();
    await expect(page).toHaveURL(/\/dashboard\/reports$/);
    await expect(
      page.getByText(msg('Features.dashboard.reports.revenueChart.singleDayTitle'))
    ).toBeVisible();
    await expect(
      page.getByText(msg('Features.dashboard.reports.forecast.projected'))
    ).toBeVisible();
  });

  test('coarse-pointer controls meet 44px touch targets', async ({ browser }) => {
    const context = await browser.newContext({
      baseURL: 'http://localhost:3000',
      viewport: { width: 375, height: 667 },
      hasTouch: true,
    });
    const page = await context.newPage();
    try {
      await page.goto('/login');
      await page.getByLabel(msg('Features.auth.login.emailLabel')).fill('john.doe@example.com');
      await page
        .getByLabel(msg('Features.auth.login.passwordLabel'), { exact: true })
        .fill('AdminDemo2026');
      await page
        .locator('form')
        .getByRole('button', { name: msg('Features.auth.login.submit') })
        .click();
      await page.waitForURL('**/dashboard', { timeout: 10000 });

      await page.goto('/dashboard/orders');
      await expect(
        page.getByRole('heading', { name: msg('Features.dashboard.orders.title') })
      ).toBeVisible();
      const navTrigger = page.getByRole('button', { name: msg('Components.sidebar.toggle') });
      const filtersButton = page.getByRole('button', {
        name: msgRegex('Features.dashboard.orders.filters'),
      });
      const newOrderLink = page
        .getByRole('link', { name: msg('Features.dashboard.orders.newOrder') })
        .first();
      for (const control of [navTrigger, filtersButton, newOrderLink]) {
        const box = await control.boundingBox();
        expect(box).not.toBeNull();
        expect(box!.height).toBeGreaterThanOrEqual(44);
        expect(box!.width).toBeGreaterThanOrEqual(44);
      }

      await filtersButton.click();
      const sheet = page.getByRole('dialog');
      await expect(sheet).toBeVisible();
      const statusSelect = sheet.getByLabel(msg('Features.dashboard.orders.statusFilter'));
      const statusBox = await statusSelect.boundingBox();
      expect(statusBox).not.toBeNull();
      expect(statusBox!.height).toBeGreaterThanOrEqual(44);
      await page.keyboard.press('Escape');

      await page.goto('/dashboard/customers');
      await expect(
        page.getByRole('heading', { name: msg('Features.dashboard.customers.title') })
      ).toBeVisible();
      const rowAction = page
        .getByRole('button', { name: msgRegex('Features.dashboard.customers.actionsMenu') })
        .first();
      const actionBox = await rowAction.boundingBox();
      expect(actionBox).not.toBeNull();
      expect(actionBox!.height).toBeGreaterThanOrEqual(44);
      expect(actionBox!.width).toBeGreaterThanOrEqual(44);
    } finally {
      await context.close();
    }
  });

  test('admin manages customer contacts and staff accounts', async ({ page }) => {
    const suffix = Date.now().toString();
    const customerName = `E2E Customer ${suffix.slice(-6)}`;
    const customerAddress = 'Av. Test 123, Buenos Aires';
    const customerNotes = 'Ring twice, gate is green';
    const customerDigits = `54911${suffix.slice(-8)}`;
    const customerPhone = `+54 9 11 ${customerDigits.slice(-8, -4)}-${customerDigits.slice(-4)}`;
    const staffName = `E2E Staff ${suffix.slice(-6)}`;
    const staffEmail = `e2e.staff.${suffix}@example.com`;

    await test.step('Sign in as admin', async () => {
      await page.goto('/login');
      await page.getByLabel(msg('Features.auth.login.emailLabel')).fill('john.doe@example.com');
      await page
        .getByLabel(msg('Features.auth.login.passwordLabel'), { exact: true })
        .fill('AdminDemo2026');
      await page
        .locator('form')
        .getByRole('button', { name: msg('Features.auth.login.submit') })
        .click();
      await page.waitForURL('**/dashboard', { timeout: 10000 });
    });

    await test.step('Create a customer and reject duplicate phone with existing details', async () => {
      await page.goto('/dashboard/customers');
      await expect(
        page.getByRole('heading', { name: msg('Features.dashboard.customers.title') })
      ).toBeVisible();

      await page
        .getByRole('button', { name: msg('Features.dashboard.customers.newPerson') })
        .click();
      let dialog = page.getByRole('dialog');
      await dialog
        .getByLabel(msg('Features.dashboard.customers.form.fullName'), { exact: true })
        .fill(customerName);
      await dialog.getByLabel(msg('Features.dashboard.customers.form.phone')).fill(customerPhone);
      await dialog
        .getByLabel(msg('Features.dashboard.customers.form.address'))
        .fill(customerAddress);
      await dialog.getByLabel(msg('Features.dashboard.customers.form.notes')).fill(customerNotes);
      await dialog
        .getByRole('button', { name: msg('Features.dashboard.customers.form.save') })
        .click();

      const row = page.getByRole('row').filter({ hasText: customerName });
      await expect(row).toBeVisible();

      await page
        .getByRole('button', { name: msg('Features.dashboard.customers.newPerson') })
        .click();
      dialog = page.getByRole('dialog');
      await dialog
        .getByLabel(msg('Features.dashboard.customers.form.fullName'), { exact: true })
        .fill('Duplicate attempt');
      await dialog.getByLabel(msg('Features.dashboard.customers.form.phone')).fill(customerPhone);
      await dialog
        .getByRole('button', { name: msg('Features.dashboard.customers.form.save') })
        .click();

      await expect(dialog.getByRole('alert')).toContainText(
        msg('Features.dashboard.customers.form.duplicatePhone', { name: customerName })
      );
      const openExisting = dialog.getByRole('button', {
        name: msg('Features.dashboard.customers.form.openExisting'),
      });
      await expect(openExisting).toBeVisible();
      await openExisting.click();
      await expect(
        dialog.getByLabel(msg('Features.dashboard.customers.form.fullName'), { exact: true })
      ).toHaveValue(customerName);
      await dialog
        .getByRole('button', { name: msg('Features.dashboard.customers.form.cancel') })
        .click();
      await expect(page.getByRole('dialog')).toHaveCount(0);
    });

    await test.step('Search customers live from the keyboard, clear the empty state, and export CSV', async () => {
      const search = page.getByRole('searchbox', {
        name: msg('Features.dashboard.customers.search.placeholder'),
      });
      await search.focus();
      await page.keyboard.type('No matching customer 9');
      await expect(page.getByText(msg('Common.table.noResults'))).toBeVisible();

      const clear = page.getByRole('button', {
        name: msg('Features.dashboard.customers.search.clear'),
      });
      await clear.focus();
      await clear.press('Enter');
      await expect(search).toHaveValue('');
      await expect(page.getByRole('row').filter({ hasText: customerName })).toBeVisible();

      const downloadPromise = page.waitForEvent('download');
      await page.getByRole('button', { name: msg('Common.table.exportCsv') }).click();
      expect((await downloadPromise).suggestedFilename()).toBe('customers.csv');
    });

    await test.step('Customer detail shows contact fields and recent orders section', async () => {
      await page.getByRole('link', { name: customerName, exact: true }).click();
      await page.waitForURL('**/dashboard/customers/*', { timeout: 10000 });

      await expect(page.getByRole('heading', { name: customerName })).toBeVisible();
      await expect(page.getByText(customerDigits)).toBeVisible();
      await expect(page.getByText(customerAddress)).toBeVisible();
      await expect(page.getByText(customerNotes)).toBeVisible();
      await expect(page.getByText(msg('CustomerDetail.noRecentOrders'))).toBeVisible();
    });

    await test.step('Edit customer contact details from the detail page', async () => {
      await page.getByRole('button', { name: msg('CustomerDetail.edit') }).click();
      const dialog = page.getByRole('dialog');
      await expect(
        dialog.getByLabel(msg('Features.dashboard.customers.form.fullName'), { exact: true })
      ).toHaveValue(customerName);
      const updatedAddress = 'Calle Actualizada 456, Buenos Aires';
      const updatedNotes = 'Updated from customer record';
      await dialog
        .getByLabel(msg('Features.dashboard.customers.form.address'))
        .fill(updatedAddress);
      await dialog.getByLabel(msg('Features.dashboard.customers.form.notes')).fill(updatedNotes);
      await dialog
        .getByRole('button', { name: msg('Features.dashboard.customers.form.save') })
        .click();

      await expect(page.getByRole('dialog')).toHaveCount(0);
      await expect(page.getByText(updatedAddress)).toBeVisible();
      await expect(page.getByText(updatedNotes)).toBeVisible();
    });

    await test.step('Staff guards block self-demotion and self-deactivation', async () => {
      await page.goto('/dashboard/staff');
      await expect(
        page.getByRole('heading', { name: msg('Features.dashboard.staff.title') })
      ).toBeVisible();

      await page
        .getByRole('button', {
          name: msg('Features.dashboard.staff.actionsMenu', { name: 'John Doe' }),
        })
        .click();
      await expect(
        page.getByRole('menuitem', { name: msg('Features.dashboard.staff.makeStaff') })
      ).toBeDisabled();
      await expect(
        page.getByRole('menuitem', { name: msg('Features.dashboard.staff.deactivate') })
      ).toBeDisabled();
      await page.keyboard.press('Escape');
    });

    await test.step('Add staff, inspect setup link, change role, and deactivate/reactivate', async () => {
      await page.getByRole('button', { name: msg('Features.dashboard.staff.addStaff') }).click();
      let dialog = page.getByRole('dialog');
      await dialog
        .getByLabel(msg('Features.dashboard.staff.form.name'), { exact: true })
        .fill(staffName);
      await dialog
        .getByLabel(msg('Features.dashboard.staff.form.email'), { exact: true })
        .fill(staffEmail);
      await dialog.getByLabel(msg('Features.dashboard.staff.form.role')).selectOption('staff');
      await dialog.getByRole('button', { name: msg('Features.dashboard.staff.form.save') }).click();

      await expect(
        page.getByRole('heading', { name: msg('Features.dashboard.staff.setup.title') })
      ).toBeVisible();
      const setupLink = page.getByLabel(msg('Features.dashboard.staff.setup.linkLabel'));
      await expect(setupLink).toHaveValue(/\/reset-password\?token=/);
      await page
        .getByRole('dialog')
        .getByRole('button', { name: msg('Features.dashboard.staff.setup.close') })
        .first()
        .click();

      const row = page.getByRole('row').filter({ hasText: staffEmail });
      await expect(row).toBeVisible();
      await expect(
        row.getByText(msg('Features.dashboard.staff.active'), { exact: true })
      ).toBeVisible();

      await page
        .getByRole('button', {
          name: msg('Features.dashboard.staff.actionsMenu', { name: staffName }),
        })
        .click();
      await page
        .getByRole('menuitem', { name: msg('Features.dashboard.staff.sendSetupLink') })
        .click();
      await expect(page.getByLabel(msg('Features.dashboard.staff.setup.linkLabel'))).toHaveValue(
        /\/reset-password\?token=/
      );
      await page
        .getByRole('dialog')
        .getByRole('button', { name: msg('Features.dashboard.staff.setup.close') })
        .first()
        .click();

      await page
        .getByRole('button', {
          name: msg('Features.dashboard.staff.actionsMenu', { name: staffName }),
        })
        .click();
      await page.getByRole('menuitem', { name: msg('Features.dashboard.staff.makeAdmin') }).click();
      await page
        .getByRole('dialog')
        .getByRole('button', { name: msg('Features.dashboard.staff.confirm') })
        .click();
      await expect(
        row.getByText(msg('Features.dashboard.customers.roleBadges.admin'), { exact: true })
      ).toBeVisible();

      await page
        .getByRole('button', {
          name: msg('Features.dashboard.staff.actionsMenu', { name: staffName }),
        })
        .click();
      await page.getByRole('menuitem', { name: msg('Features.dashboard.staff.makeStaff') }).click();
      await page
        .getByRole('dialog')
        .getByRole('button', { name: msg('Features.dashboard.staff.confirm') })
        .click();
      await expect(
        row.getByText(msg('Features.dashboard.customers.roleBadges.staff'), { exact: true })
      ).toBeVisible();

      await page
        .getByRole('button', {
          name: msg('Features.dashboard.staff.actionsMenu', { name: staffName }),
        })
        .click();
      await page
        .getByRole('menuitem', { name: msg('Features.dashboard.staff.deactivate') })
        .click();
      await page
        .getByRole('dialog')
        .getByRole('button', { name: msg('Features.dashboard.staff.confirm') })
        .click();
      await expect(
        row.getByText(msg('Features.dashboard.staff.inactive'), { exact: true })
      ).toBeVisible();

      await page
        .getByRole('button', {
          name: msg('Features.dashboard.staff.actionsMenu', { name: staffName }),
        })
        .click();
      await page
        .getByRole('menuitem', { name: msg('Features.dashboard.staff.reactivate') })
        .click();
      await page
        .getByRole('dialog')
        .getByRole('button', { name: msg('Features.dashboard.staff.confirm') })
        .click();
      await expect(
        row.getByText(msg('Features.dashboard.staff.active'), { exact: true })
      ).toBeVisible();
    });

    await test.step('Admin reviews complete order history and actor timelines', async () => {
      await page.goto('/dashboard/orders');
      await expect(
        page.getByRole('heading', { name: msg('Features.dashboard.orders.title') })
      ).toBeVisible();
      await page.getByRole('button', { name: msg('Features.dashboard.orders.selectDay') }).click();
      await page.getByRole('link', { name: msg('Features.dashboard.orders.historyLink') }).click();
      await page.waitForURL('**/dashboard/orders/history', { timeout: 10000 });
      await expect(
        page.getByRole('heading', { name: msg('Features.dashboard.orderHistory.title') })
      ).toBeVisible();
      await expect(
        page.getByText(msg('Features.dashboard.orderHistory.payoutEmpty'))
      ).toBeVisible();

      await page
        .getByRole('searchbox', {
          name: msgRegex('Features.dashboard.orderHistory.searchPlaceholder'),
        })
        .fill('Alice');
      await page
        .getByRole('button', { name: msg('Features.dashboard.orderHistory.apply') })
        .click();
      const row = page.getByRole('row').filter({ hasText: 'Alice Johnson' });
      await expect(row).toBeVisible();
      await expect(page.getByRole('row').filter({ hasText: 'Jane Smith' })).toHaveCount(0);
      await expect(page).toHaveURL(/\/dashboard\/orders\/history$/);

      await row
        .getByRole('button', { name: msgRegex('Features.dashboard.table.row.viewDetails') })
        .click();
      const dialog = page.getByRole('dialog');
      await expect(dialog).toBeVisible();
      await expect(dialog.getByText(msg('Features.dashboard.details.activity'))).toBeVisible();
      await expect(dialog.getByText(msg('Features.dashboard.details.contact'))).toBeVisible();
      await expect(dialog.getByText(msg('Features.dashboard.details.fulfillment'))).toBeVisible();
      await expect(dialog.getByText('John Doe').first()).toBeVisible();
      await expect(
        dialog.getByRole('button', { name: msg('Features.dashboard.details.markPaid') })
      ).toHaveCount(0);
      await page.keyboard.press('Escape');
      await expect(page.getByRole('dialog')).toHaveCount(0);

      await page
        .getByRole('button', { name: msg('Features.dashboard.orderHistory.clear') })
        .click();
      await expect(page.getByRole('row').filter({ hasText: 'Jane Smith' }).first()).toBeVisible();
    });

    await test.step('Adjust stock from inventory actions', async () => {
      await page.goto('/dashboard/inventory');
      await expect(
        page.getByRole('heading', { name: msg('Features.dashboard.inventory.title'), exact: true })
      ).toBeVisible();

      const row = page.getByRole('row').filter({ hasText: 'Meat' });
      await expect(row).toBeVisible();
      await page
        .getByRole('button', {
          name: msg('Features.dashboard.inventory.inventoryTable.openMenu', { name: 'Meat' }),
        })
        .click();
      await page
        .getByRole('menuitem', {
          name: msg('Features.dashboard.inventory.inventoryTable.actions.adjustStock'),
        })
        .click();

      const dialog = page.getByRole('dialog');
      await dialog
        .getByLabel(msg('Features.dashboard.inventory.inventoryTable.adjust.quantity'))
        .fill('2');
      await dialog
        .getByLabel(msg('Features.dashboard.inventory.inventoryTable.adjust.reason'))
        .fill('E2E delivery');
      await dialog
        .getByRole('button', {
          name: msg('Features.dashboard.inventory.inventoryTable.adjust.save'),
        })
        .click();
      await expect(page.getByRole('dialog')).toHaveCount(0);
      await expect(row.getByText('27', { exact: true })).toBeVisible();
    });
  });
});
