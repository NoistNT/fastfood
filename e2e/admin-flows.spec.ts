import { test, expect } from '@playwright/test';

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
    await page.getByLabel('Email').fill('john.doe@example.com');
    await page.getByLabel('Password', { exact: true }).fill('AdminDemo2026');
    await page.locator('form').getByRole('button', { name: 'Sign In' }).click();
    await page.waitForURL('**/dashboard', { timeout: 10000 });

    await page.goto('/dashboard/orders/history');
    await expect(page.getByRole('heading', { name: 'Order history' })).toBeVisible();

    const filtersButton = page.getByRole('button', { name: /^Filters/ });
    await filtersButton.click();
    const sheet = page.getByRole('dialog');
    await expect(sheet).toBeVisible();
    await sheet.getByLabel('Filter by status').selectOption('completed');
    await sheet.getByRole('button', { name: 'Apply filters' }).click();

    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(page.getByRole('listitem').filter({ hasText: 'Alice Johnson' })).toHaveCount(0);
    await expect(page.getByRole('listitem').filter({ hasText: 'Jane Smith' })).toHaveCount(1);
    await expect(filtersButton).toContainText('(1)');

    await page.goto('/dashboard/orders');
    await expect(page.getByRole('heading', { name: 'Orders' })).toBeVisible();
    await page.getByRole('button', { name: /^Filters/ }).click();
    const ordersSheet = page.getByRole('dialog');
    await expect(ordersSheet).toBeVisible();
    await ordersSheet.getByLabel('Filter by status').selectOption('completed');
    await expect(page).toHaveURL(/status=completed/);
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);

    await page.goto('/dashboard/reports?period=1w');
    await expect(page.getByRole('heading', { name: 'Reports' })).toBeVisible();
    await expect(page.getByText('Period summary')).toBeVisible();
    await expect(page.getByRole('button', { name: '1 Week' })).toBeVisible();
    await expect(page.getByText('Projected next 30 days')).toBeVisible();

    await page.getByRole('button', { name: '1 Week' }).click();
    await page.getByRole('menuitem', { name: '30 Days' }).click();
    await expect(page.getByRole('button', { name: '30 Days' })).toBeVisible();
    await expect(page).toHaveURL(/\/dashboard\/reports$/);
    await expect(page.getByText('Only one day with revenue')).toBeVisible();
    await expect(page.getByText('Projected next 30 days')).toBeVisible();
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
      await page.getByLabel('Email').fill('john.doe@example.com');
      await page.getByLabel('Password', { exact: true }).fill('AdminDemo2026');
      await page.locator('form').getByRole('button', { name: 'Sign In' }).click();
      await page.waitForURL('**/dashboard', { timeout: 10000 });

      await page.goto('/dashboard/orders');
      await expect(page.getByRole('heading', { name: 'Orders' })).toBeVisible();
      const navTrigger = page.getByRole('button', { name: 'Toggle navigation' });
      const filtersButton = page.getByRole('button', { name: /^Filters/ });
      const newOrderLink = page.getByRole('link', { name: 'New order' }).first();
      for (const control of [navTrigger, filtersButton, newOrderLink]) {
        const box = await control.boundingBox();
        expect(box).not.toBeNull();
        expect(box!.height).toBeGreaterThanOrEqual(44);
        expect(box!.width).toBeGreaterThanOrEqual(44);
      }

      await filtersButton.click();
      const sheet = page.getByRole('dialog');
      await expect(sheet).toBeVisible();
      const statusSelect = sheet.getByLabel('Filter by status');
      const statusBox = await statusSelect.boundingBox();
      expect(statusBox).not.toBeNull();
      expect(statusBox!.height).toBeGreaterThanOrEqual(44);
      await page.keyboard.press('Escape');

      await page.goto('/dashboard/customers');
      await expect(page.getByRole('heading', { name: 'Customers' })).toBeVisible();
      const rowAction = page.getByRole('button', { name: /Actions for/ }).first();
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
      await page.getByLabel('Email').fill('john.doe@example.com');
      await page.getByLabel('Password', { exact: true }).fill('AdminDemo2026');
      await page.locator('form').getByRole('button', { name: 'Sign In' }).click();
      await page.waitForURL('**/dashboard', { timeout: 10000 });
    });

    await test.step('Create a customer and reject duplicate phone with existing details', async () => {
      await page.goto('/dashboard/customers');
      await expect(page.getByRole('heading', { name: 'Customers' })).toBeVisible();

      await page.getByRole('button', { name: 'New customer' }).click();
      let dialog = page.getByRole('dialog');
      await dialog.getByLabel('Name', { exact: true }).fill(customerName);
      await dialog.getByLabel('Phone number').fill(customerPhone);
      await dialog.getByLabel('Address').fill(customerAddress);
      await dialog.getByLabel('Notes').fill(customerNotes);
      await dialog.getByRole('button', { name: 'Save customer' }).click();

      const row = page.getByRole('row').filter({ hasText: customerName });
      await expect(row).toBeVisible();

      await page.getByRole('button', { name: 'New customer' }).click();
      dialog = page.getByRole('dialog');
      await dialog.getByLabel('Name', { exact: true }).fill('Duplicate attempt');
      await dialog.getByLabel('Phone number').fill(customerPhone);
      await dialog.getByRole('button', { name: 'Save customer' }).click();

      await expect(dialog.getByRole('alert')).toContainText(
        `Phone number already belongs to ${customerName}.`
      );
      const openExisting = dialog.getByRole('button', { name: 'Open existing customer' });
      await expect(openExisting).toBeVisible();
      await openExisting.click();
      await expect(dialog.getByLabel('Name', { exact: true })).toHaveValue(customerName);
      await dialog.getByRole('button', { name: 'Cancel' }).click();
      await expect(page.getByRole('dialog')).toHaveCount(0);
    });

    await test.step('Search customers live from the keyboard, clear the empty state, and export CSV', async () => {
      const search = page.getByRole('searchbox', {
        name: 'Search name, phone, address, or notes...',
      });
      await search.focus();
      await page.keyboard.type('No matching customer 9');
      await expect(page.getByText('No results.')).toBeVisible();

      const clear = page.getByRole('button', { name: 'Clear search' });
      await clear.focus();
      await clear.press('Enter');
      await expect(search).toHaveValue('');
      await expect(page.getByRole('row').filter({ hasText: customerName })).toBeVisible();

      const downloadPromise = page.waitForEvent('download');
      await page.getByRole('button', { name: 'Export CSV' }).click();
      expect((await downloadPromise).suggestedFilename()).toBe('customers.csv');
    });

    await test.step('Customer detail shows contact fields and recent orders section', async () => {
      await page.getByRole('link', { name: customerName, exact: true }).click();
      await page.waitForURL('**/dashboard/customers/*', { timeout: 10000 });

      await expect(page.getByRole('heading', { name: customerName })).toBeVisible();
      await expect(page.getByText(customerDigits)).toBeVisible();
      await expect(page.getByText(customerAddress)).toBeVisible();
      await expect(page.getByText(customerNotes)).toBeVisible();
      await expect(page.getByText('No orders for this customer yet.')).toBeVisible();
    });

    await test.step('Edit customer contact details from the detail page', async () => {
      await page.getByRole('button', { name: 'Edit' }).click();
      const dialog = page.getByRole('dialog');
      await expect(dialog.getByLabel('Name', { exact: true })).toHaveValue(customerName);
      const updatedAddress = 'Calle Actualizada 456, Buenos Aires';
      const updatedNotes = 'Updated from customer record';
      await dialog.getByLabel('Address').fill(updatedAddress);
      await dialog.getByLabel('Notes').fill(updatedNotes);
      await dialog.getByRole('button', { name: 'Save customer' }).click();

      await expect(page.getByRole('dialog')).toHaveCount(0);
      await expect(page.getByText(updatedAddress)).toBeVisible();
      await expect(page.getByText(updatedNotes)).toBeVisible();
    });

    await test.step('Staff guards block self-demotion and self-deactivation', async () => {
      await page.goto('/dashboard/staff');
      await expect(page.getByRole('heading', { name: 'Staff' })).toBeVisible();

      await page.getByRole('button', { name: 'Actions for John Doe' }).click();
      await expect(page.getByRole('menuitem', { name: 'Make staff' })).toBeDisabled();
      await expect(page.getByRole('menuitem', { name: 'Deactivate' })).toBeDisabled();
      await page.keyboard.press('Escape');
    });

    await test.step('Add staff, inspect setup link, change role, and deactivate/reactivate', async () => {
      await page.getByRole('button', { name: 'Add staff' }).click();
      let dialog = page.getByRole('dialog');
      await dialog.getByLabel('Name', { exact: true }).fill(staffName);
      await dialog.getByLabel('Email', { exact: true }).fill(staffEmail);
      await dialog.getByLabel('Role').selectOption('staff');
      await dialog.getByRole('button', { name: 'Add staff' }).click();

      await expect(page.getByRole('heading', { name: 'Setup link' })).toBeVisible();
      const setupLink = page.getByLabel('Setup or reset link');
      await expect(setupLink).toHaveValue(/\/reset-password\?token=/);
      await page.getByRole('dialog').getByRole('button', { name: 'Close' }).first().click();

      const row = page.getByRole('row').filter({ hasText: staffEmail });
      await expect(row).toBeVisible();
      await expect(row.getByText('Active', { exact: true })).toBeVisible();

      await page.getByRole('button', { name: `Actions for ${staffName}` }).click();
      await page.getByRole('menuitem', { name: 'Send setup/reset link' }).click();
      await expect(page.getByLabel('Setup or reset link')).toHaveValue(/\/reset-password\?token=/);
      await page.getByRole('dialog').getByRole('button', { name: 'Close' }).first().click();

      await page.getByRole('button', { name: `Actions for ${staffName}` }).click();
      await page.getByRole('menuitem', { name: 'Make admin' }).click();
      await page.getByRole('dialog').getByRole('button', { name: 'Confirm' }).click();
      await expect(row.getByText('Admin', { exact: true })).toBeVisible();

      await page.getByRole('button', { name: `Actions for ${staffName}` }).click();
      await page.getByRole('menuitem', { name: 'Make staff' }).click();
      await page.getByRole('dialog').getByRole('button', { name: 'Confirm' }).click();
      await expect(row.getByText('Staff', { exact: true })).toBeVisible();

      await page.getByRole('button', { name: `Actions for ${staffName}` }).click();
      await page.getByRole('menuitem', { name: 'Deactivate' }).click();
      await page.getByRole('dialog').getByRole('button', { name: 'Confirm' }).click();
      await expect(row.getByText('Inactive', { exact: true })).toBeVisible();

      await page.getByRole('button', { name: `Actions for ${staffName}` }).click();
      await page.getByRole('menuitem', { name: 'Reactivate' }).click();
      await page.getByRole('dialog').getByRole('button', { name: 'Confirm' }).click();
      await expect(row.getByText('Active', { exact: true })).toBeVisible();
    });

    await test.step('Admin reviews complete order history and actor timelines', async () => {
      await page.goto('/dashboard/orders');
      await expect(page.getByRole('heading', { name: 'Orders' })).toBeVisible();
      await page.getByRole('button', { name: 'Choose day' }).click();
      await page.getByRole('link', { name: 'Order history' }).click();
      await page.waitForURL('**/dashboard/orders/history', { timeout: 10000 });
      await expect(page.getByRole('heading', { name: 'Order history' })).toBeVisible();
      await expect(page.getByText('No completed deliveries in this range.')).toBeVisible();

      await page.getByRole('searchbox', { name: /Search customer/ }).fill('Alice');
      await page.getByRole('button', { name: 'Apply filters' }).click();
      const row = page.getByRole('row').filter({ hasText: 'Alice Johnson' });
      await expect(row).toBeVisible();
      await expect(page.getByRole('row').filter({ hasText: 'Jane Smith' })).toHaveCount(0);
      await expect(page).toHaveURL(/\/dashboard\/orders\/history$/);

      await row.getByRole('button', { name: /View Details/ }).click();
      const dialog = page.getByRole('dialog');
      await expect(dialog).toBeVisible();
      await expect(dialog.getByText('Activity')).toBeVisible();
      await expect(dialog.getByText('Contact')).toBeVisible();
      await expect(dialog.getByText('Fulfillment')).toBeVisible();
      await expect(dialog.getByText('John Doe').first()).toBeVisible();
      await expect(dialog.getByRole('button', { name: 'Mark paid' })).toHaveCount(0);
      await page.keyboard.press('Escape');
      await expect(page.getByRole('dialog')).toHaveCount(0);

      await page.getByRole('button', { name: 'Clear filters' }).click();
      await expect(page.getByRole('row').filter({ hasText: 'Jane Smith' }).first()).toBeVisible();
    });

    await test.step('Adjust stock from inventory actions', async () => {
      await page.goto('/dashboard/inventory');
      await expect(page.getByRole('heading', { name: 'Inventory', exact: true })).toBeVisible();

      const row = page.getByRole('row').filter({ hasText: 'Meat' });
      await expect(row).toBeVisible();
      await page.getByRole('button', { name: 'Open actions for Meat' }).click();
      await page.getByRole('menuitem', { name: 'Adjust Stock' }).click();

      const dialog = page.getByRole('dialog');
      await dialog.getByLabel('Quantity').fill('2');
      await dialog.getByLabel('Reason').fill('E2E delivery');
      await dialog.getByRole('button', { name: 'Save movement' }).click();
      await expect(page.getByRole('dialog')).toHaveCount(0);
      await expect(row.getByText('27', { exact: true })).toBeVisible();
    });
  });
});
