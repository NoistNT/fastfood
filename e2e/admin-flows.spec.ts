import { test, expect } from '@playwright/test';

import { isE2EDatabaseEnabled } from '@/e2e/environment';
import { signIn } from '@/e2e/helpers/auth';
import { closeLayerWithEscape } from '@/e2e/helpers/dialogs';
import { msg, msgRegex } from '@/e2e/helpers/i18n';
import { requireBoundingBox } from '@/e2e/helpers/layout';
import { chooseOption } from '@/e2e/helpers/select';

test.describe('Admin operations flows', () => {
  // Requires a real (seeded) database, same as the staff journey. Skipped by
  // default in CI; set E2E_DB_URL to run against a seeded database.
  test.skip(!isE2EDatabaseEnabled(), 'Requires database connectivity - skipped in CI');

  test('admin filters orders on mobile and switches reports period with URL state', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 375, height: 667 });
    await signIn(page, 'john.doe@example.com', 'AdminDemo2026');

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
    await chooseOption(
      page,
      sheet.getByLabel(msg('Features.dashboard.orderHistory.statusFilter')),
      msg('Features.dashboard.table.row.status.completed')
    );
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
    await chooseOption(
      page,
      ordersSheet.getByLabel(msg('Features.dashboard.orders.statusFilter')),
      msg('Features.dashboard.table.row.status.completed')
    );
    await ordersSheet.getByRole('button', { name: msg('Features.dashboard.orders.apply') }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(page).toHaveURL(/status=completed/);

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
      .getByRole('menuitemcheckbox', {
        name: msg('Features.dashboard.reports.revenueChart.periods.30d'),
      })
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
      await signIn(page, 'john.doe@example.com', 'AdminDemo2026');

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
        const box = await requireBoundingBox(control);
        expect(box.height).toBeGreaterThanOrEqual(44);
        expect(box.width).toBeGreaterThanOrEqual(44);
      }

      await filtersButton.click();
      const sheet = page.getByRole('dialog');
      await expect(sheet).toBeVisible();
      const statusSelect = sheet.getByLabel(msg('Features.dashboard.orders.statusFilter'));
      const statusBox = await requireBoundingBox(statusSelect);
      expect(statusBox.height).toBeGreaterThanOrEqual(44);
      await closeLayerWithEscape(page, sheet);

      const dayTrigger = page.getByRole('button', {
        name: msgRegex('Features.dashboard.orders.selectDay'),
      });
      await dayTrigger.click();
      const dayPopover = page.locator('[data-slot="popover-content"]');
      await expect(dayPopover).toBeVisible();
      const historyLink = dayPopover.getByRole('link', {
        name: msg('Features.dashboard.orders.historyLink'),
      });
      const historyBox = await requireBoundingBox(historyLink);
      expect(historyBox.height).toBeGreaterThanOrEqual(44);
      await closeLayerWithEscape(page, dayPopover);

      await page.goto('/dashboard/customers');
      await expect(
        page.getByRole('heading', { name: msg('Features.dashboard.customers.title') })
      ).toBeVisible();
      const rowAction = page
        .getByRole('button', { name: msgRegex('Features.dashboard.customers.actionsMenu') })
        .first();
      const actionBox = await requireBoundingBox(rowAction);
      expect(actionBox.height).toBeGreaterThanOrEqual(44);
      expect(actionBox.width).toBeGreaterThanOrEqual(44);
    } finally {
      await context.close();
    }
  });

  test('admin manages customer contacts and staff accounts', async ({ page }) => {
    const suffix = Date.now().toString();
    const customerName = `E2E Customer ${suffix.slice(-6)}`;
    const customerAddress = 'Av. Test 123, Buenos Aires';
    const customerDirections = 'Ring twice, gate is green';
    const customerDigits = `54911${suffix.slice(-8)}`;
    const customerPhone = `+54 9 11 ${customerDigits.slice(-8, -4)}-${customerDigits.slice(-4)}`;
    const staffName = `E2E Staff ${suffix.slice(-6)}`;
    const staffEmail = `e2e.staff.${suffix}@example.com`;

    await test.step('Sign in as admin', async () => {
      await signIn(page, 'john.doe@example.com', 'AdminDemo2026');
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
        .getByLabel(msgRegex('Features.dashboard.customers.form.fullName'))
        .fill(customerName);
      await dialog.getByLabel(msg('Features.dashboard.customers.form.phone')).fill(customerPhone);
      await dialog
        .getByRole('button', { name: msg('Features.dashboard.customers.form.addAddress') })
        .click();
      await dialog
        .getByLabel(msgRegex('Features.dashboard.customers.form.address'))
        .fill(customerAddress);
      await dialog
        .getByLabel(msgRegex('Features.dashboard.customers.form.directions'))
        .fill(customerDirections);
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
        .getByLabel(msgRegex('Features.dashboard.customers.form.fullName'))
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
        dialog.getByLabel(msgRegex('Features.dashboard.customers.form.fullName'))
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
      await expect(page.getByText(msg('Features.dashboard.customers.noResults'))).toBeVisible();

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
      await expect(page.getByText(customerDirections)).toBeVisible();
      await expect(page.getByText(msg('CustomerDetail.noRecentOrders'))).toBeVisible();
    });

    await test.step('Edit customer contact details from the detail page', async () => {
      await page.getByRole('button', { name: msg('CustomerDetail.edit') }).click();
      const dialog = page.getByRole('dialog');
      await expect(
        dialog.getByLabel(msgRegex('Features.dashboard.customers.form.fullName'))
      ).toHaveValue(customerName);
      const updatedAddress = 'Calle Actualizada 456, Buenos Aires';
      const updatedDirections = 'Updated from customer record';
      await dialog
        .getByLabel(msgRegex('Features.dashboard.customers.form.address'))
        .fill(updatedAddress);
      await dialog
        .getByLabel(msgRegex('Features.dashboard.customers.form.directions'))
        .fill(updatedDirections);
      await dialog
        .getByRole('button', { name: msg('Features.dashboard.customers.form.save') })
        .click();

      await expect(page.getByRole('dialog')).toHaveCount(0);
      await expect(page.getByText(updatedAddress)).toBeVisible();
      await expect(page.getByText(updatedDirections)).toBeVisible();
    });

    await test.step('Add a second saved address and make it usual', async () => {
      const secondAddress = 'Calle Nueva 789, Lanús';
      const secondDirections = 'Timbre 7B';
      await page.getByRole('button', { name: msg('CustomerDetail.edit') }).click();
      const dialog = page.getByRole('dialog');
      await dialog
        .getByRole('button', { name: msg('Features.dashboard.customers.form.addAddress') })
        .click();
      const addressInputs = dialog.getByLabel(
        msgRegex('Features.dashboard.customers.form.address')
      );
      await expect(addressInputs).toHaveCount(2);
      await addressInputs.nth(1).fill(secondAddress);
      const directionInputs = dialog.getByLabel(
        msgRegex('Features.dashboard.customers.form.directions')
      );
      await directionInputs.nth(1).fill(secondDirections);
      await dialog
        .getByRole('button', { name: msg('Features.dashboard.customers.form.setAsUsual') })
        .click();
      await dialog
        .getByRole('button', { name: msg('Features.dashboard.customers.form.save') })
        .click();

      await expect(page.getByRole('dialog')).toHaveCount(0);
      await expect(page.getByText(secondAddress)).toBeVisible();
      await expect(page.getByText(secondDirections)).toBeVisible();
      const secondAddressCard = page.getByRole('listitem').filter({ hasText: secondAddress });
      await expect(secondAddressCard.getByText(msg('CustomerDetail.usual'))).toBeVisible();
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
      await closeLayerWithEscape(page, page.getByRole('menu'));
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
      await chooseOption(
        page,
        dialog.getByLabel(msg('Features.dashboard.staff.form.role')),
        msg('Features.dashboard.staff.form.roleStaff')
      );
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
      await expect(dialog.getByText(msg('Features.dashboard.details.takenBy'))).toBeVisible();
      await expect(dialog.getByText('John Doe').first()).toBeVisible();
      await expect(
        dialog.getByRole('button', {
          name: msgRegex('Features.dashboard.details.recordPaymentWithMethod'),
        })
      ).toHaveCount(0);
      await expect(
        dialog.getByRole('button', { name: msg('Features.dashboard.details.markUnpaid') })
      ).toHaveCount(0);
      await closeLayerWithEscape(page, dialog);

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
