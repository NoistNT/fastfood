import { test, expect } from '@playwright/test';

test.describe('Staff operations journey', () => {
  // Requires a real (seeded) database. Skipped by default in CI; set
  // E2E_DB_URL to run it against a seeded database (e.g. the dedicated CI job).
  test.skip(
    (!!process.env.CI || !!process.env.PLAYWRIGHT_CI) && !process.env.E2E_DB_URL,
    'Requires database connectivity - skipped in CI'
  );

  test('staff signs in, takes an order, and moves it forward', async ({ page }) => {
    const customerName = `Walk-in ${Date.now()}`;
    const suffix = Date.now().toString().slice(-8);
    const customerPhone = `+54 9 11 ${suffix.slice(0, 4)}-${suffix.slice(4)}`;

    await test.step('Sign in as staff', async () => {
      await page.goto('/login');
      await page.getByLabel('Email').fill('bob.brown@example.com');
      await page.getByLabel('Password', { exact: true }).fill('StaffDemo2026');
      await page.locator('form').getByRole('button', { name: 'Sign In' }).click();
      await page.waitForURL('**/dashboard', { timeout: 10000 });
    });

    await test.step('Take a phone order', async () => {
      await page.goto('/dashboard/orders/new');
      await expect(page.getByRole('heading', { name: 'New order' })).toBeVisible();

      await page.getByRole('textbox', { name: 'Search by name or phone…' }).fill(customerName);
      await page.getByRole('button', { name: 'Create customer' }).click();
      await page.getByRole('textbox', { name: 'Name', exact: true }).fill(customerName);
      await page.getByRole('textbox', { name: 'Phone number', exact: true }).fill(customerPhone);
      await page.getByRole('button', { name: 'Add item' }).click();
      await page.getByRole('button', { name: 'Create order' }).click();

      await page.waitForURL('**/dashboard/orders', { timeout: 10000 });
      await expect(page.getByRole('heading', { name: 'Orders' })).toBeVisible();
      const card = page.locator('article').filter({ hasText: customerName });
      await expect(card.getByRole('heading', { name: customerName })).toBeVisible();
      await expect(card.getByText('Taken by Bob Brown')).toBeVisible();
      await expect(card.getByText('Unpaid · Cash')).toBeVisible();
    });

    await test.step('Open details and advance status', async () => {
      const card = page.locator('article').filter({ hasText: customerName });
      await card.getByRole('button', { name: 'Order actions' }).click();
      await page.getByRole('menuitem', { name: 'View Details' }).click();
      await expect(page.getByRole('dialog')).toBeVisible();
      await page.keyboard.press('Escape');

      await card.getByRole('button', { name: 'Start preparing' }).click();
      await expect(card.getByText('Preparing')).toBeVisible();
    });

    await test.step('Collapse and persist the desktop sidebar', async () => {
      const sidebar = page.locator('#dashboard-sidebar');
      await page.getByRole('button', { name: 'Collapse sidebar' }).click();
      await expect(sidebar).toHaveAttribute('data-collapsed', 'true');
      await page.reload();
      await expect(sidebar).toHaveAttribute('data-collapsed', 'true');
      await page.getByRole('button', { name: 'Expand sidebar' }).click();
      await expect(sidebar).toHaveAttribute('data-collapsed', 'false');
    });

    await test.step('Log out from the sidebar account menu', async () => {
      await page.getByRole('button', { name: /Bob Brown/ }).click();
      await page.getByRole('menuitem', { name: 'Logout' }).click();
      await page.waitForURL('**/login', { timeout: 10000 });
      await expect(page.getByRole('button', { name: 'Sign In' })).toBeVisible();
    });
  });

  test('dashboard shell stays mounted across navigation', async ({ page }) => {
    await page.goto('/login');
    await page.getByLabel('Email').fill('john.doe@example.com');
    await page.getByLabel('Password', { exact: true }).fill('AdminDemo2026');
    await page.locator('form').getByRole('button', { name: 'Sign In' }).click();
    await page.waitForURL('**/dashboard', { timeout: 10000 });
    await page.waitForSelector('#dashboard-sidebar');

    await page.evaluate(() => {
      const markedWindow = window as Window & { __shellSidebar?: Element | null };
      markedWindow.__shellSidebar = document.querySelector('#dashboard-sidebar');
    });

    for (const [label, path] of [
      ['Orders', '/dashboard/orders'],
      ['Customers', '/dashboard/customers'],
      ['Products', '/dashboard/products'],
    ] as const) {
      await page
        .locator('#dashboard-sidebar')
        .getByRole('link', { name: label, exact: true })
        .click();
      await page.waitForURL(`**${path}`, { timeout: 10000 });
      await page.waitForSelector('main');
      const sameSidebar = await page.evaluate(() => {
        const markedWindow = window as Window & { __shellSidebar?: Element | null };
        return (
          markedWindow.__shellSidebar instanceof Element &&
          markedWindow.__shellSidebar === document.querySelector('#dashboard-sidebar')
        );
      });
      expect(sameSidebar).toBe(true);
    }

    const shellHasMotion = await page.evaluate(() => {
      let node = document.querySelector('#dashboard-sidebar')?.parentElement ?? null;
      while (node && node !== document.body) {
        const style = getComputedStyle(node);
        if (style.transform !== 'none' || Number(style.opacity) < 1) return true;
        node = node.parentElement;
      }
      return false;
    });
    expect(shellHasMotion).toBe(false);
  });

  test('unauthenticated user cannot access protected or retired routes', async ({ page }) => {
    for (const path of ['/dashboard', '/products', '/order', '/register', '/profile']) {
      await page.goto(path);
      await expect(page).toHaveURL(/\/login/);
    }
  });

  test('accessibility keyboard navigation', async ({ page }) => {
    await page.goto('/login');
    const email = page.getByLabel('Email');
    const password = page.getByLabel('Password', { exact: true });
    const submit = page.locator('form').getByRole('button', { name: 'Sign In' });

    await email.focus();
    await expect(email).toBeFocused();
    await email.type(`keyboard${Date.now()}@example.com`);

    await password.focus();
    await expect(password).toBeFocused();
    await password.type('password123');

    await password.press('Tab');
    const nextTag = await page.evaluate(() => document.activeElement?.tagName);
    expect(nextTag).not.toBe('INPUT');

    await submit.focus();
    await expect(submit).toBeFocused();
    await submit.press('Enter');

    // Invalid credentials keep us on the login page
    await expect(page).toHaveURL(/\/login/);
  });
});
