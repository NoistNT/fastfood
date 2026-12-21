import { test, expect } from '@playwright/test';

import { isE2EDatabaseEnabled } from '@/e2e/environment';
import { signIn } from '@/e2e/helpers/auth';
import { closeLayerWithEscape } from '@/e2e/helpers/dialogs';
import { msg, msgRegex } from '@/e2e/helpers/i18n';
import { requireBoundingBox } from '@/e2e/helpers/layout';

test.describe('Staff operations journey', () => {
  // Requires a real (seeded) database. Skipped by default in CI; set
  // E2E_DB_URL to run it against a seeded database (e.g. the dedicated CI job).
  test.skip(!isE2EDatabaseEnabled(), 'Requires database connectivity - skipped in CI');

  test('staff signs in, takes an order, and moves it forward', async ({ page }) => {
    const customerName = `Walk-in ${Date.now()}`;
    const suffix = Date.now().toString().slice(-8);
    const customerPhone = `+54 9 11 ${suffix.slice(0, 4)}-${suffix.slice(4)}`;
    const createdOrder = (layout?: 'grid' | 'list') =>
      page
        .locator(layout ? `article[data-layout="${layout}"]` : 'article')
        .filter({ hasText: customerName });

    await test.step('Sign in as staff', async () => {
      await signIn(page, 'bob.brown@example.com', 'StaffDemo2026');
    });

    await test.step('Take a phone order', async () => {
      await page.goto('/dashboard/orders/new');
      await expect(
        page.getByRole('heading', { name: msg('Features.dashboard.intake.title') })
      ).toBeVisible();

      await page
        .getByRole('combobox', { name: msg('Features.dashboard.intake.searchPlaceholder') })
        .fill(customerName);
      await page
        .getByRole('button', { name: msg('Features.dashboard.intake.createCustomerAction') })
        .click();
      await page
        .getByRole('textbox', { name: msgRegex('Features.dashboard.intake.name') })
        .fill(customerName);
      await page
        .getByRole('textbox', { name: msgRegex('Features.dashboard.intake.phone') })
        .fill(customerPhone);
      const menuSearch = page.getByRole('combobox', {
        name: msg('Features.dashboard.intake.productSearchLabel'),
      });
      await menuSearch.focus();
      await page.keyboard.press('ArrowDown');
      await page.keyboard.press('Enter');
      await expect(
        page.getByRole('button', {
          name: `${msg('Features.dashboard.intake.removeItem')} 1`,
        })
      ).toBeVisible();
      await page
        .getByRole('radio', { name: msg('Features.dashboard.intake.paid'), exact: true })
        .check({ force: true });
      await expect(
        page.getByRole('radio', { name: msg('Features.dashboard.intake.cash'), exact: true })
      ).toBeAttached();
      await page
        .getByRole('radio', { name: msg('Features.dashboard.intake.unpaid'), exact: true })
        .check({ force: true });
      await expect(
        page.getByRole('radio', { name: msg('Features.dashboard.intake.cash'), exact: true })
      ).toHaveCount(0);
      await page.getByRole('button', { name: msg('Features.dashboard.intake.submit') }).click();

      await page.waitForURL('**/dashboard/orders', { timeout: 10000 });
      await expect(
        page.getByRole('heading', { name: msg('Features.dashboard.orders.title') })
      ).toBeVisible();
      const card = createdOrder();
      await expect(card).toHaveCount(1);
      await expect(card.getByRole('heading', { name: customerName })).toBeVisible();
      await expect(
        card.getByText(msg('Features.dashboard.table.row.paymentStatus.unpaid'), { exact: true })
      ).toBeVisible();
      await expect(
        card.getByText(msg('Features.dashboard.table.row.paymentMethod.cash'))
      ).toHaveCount(0);
    });

    await test.step('Browse days and switch grid/list views', async () => {
      await page
        .getByRole('button', { name: msg('Features.dashboard.orders.previousDay') })
        .click();
      await page.waitForURL(/\/dashboard\/orders\?date=\d{4}-\d{2}-\d{2}/, {
        timeout: 10000,
      });
      await expect(
        page.getByRole('button', { name: msg('Features.dashboard.orders.today') })
      ).toBeVisible();
      await page.getByRole('button', { name: msg('Features.dashboard.orders.today') }).click();
      await page.waitForURL('**/dashboard/orders', { timeout: 10000 });
      await expect(createdOrder('grid')).toHaveCount(1);
      await expect(createdOrder('grid')).toBeVisible();

      await page.getByRole('button', { name: msg('Features.dashboard.orders.viewList') }).click();
      await expect(createdOrder('list')).toHaveCount(1);
      await expect(createdOrder('list')).toBeVisible();
      await page.reload();
      await expect(createdOrder('list')).toHaveCount(1);
      await expect(createdOrder('list')).toBeVisible();
      await page.getByRole('button', { name: msg('Features.dashboard.orders.viewGrid') }).click();
      await expect(createdOrder('grid')).toHaveCount(1);
      await expect(createdOrder('grid')).toBeVisible();
    });

    await test.step('Open details and advance status', async () => {
      const card = createdOrder();
      await expect(card).toHaveCount(1);
      await card
        .getByRole('button', { name: msgRegex('Features.dashboard.orders.orderActionsFor') })
        .click();
      await page
        .getByRole('menuitem', { name: msg('Features.dashboard.table.row.viewDetails') })
        .click();
      const dialog = page.getByRole('dialog');
      await expect(dialog.getByText('Bob Brown').first()).toBeVisible();
      await closeLayerWithEscape(page, dialog);

      await card
        .getByRole('button', { name: msg('Features.dashboard.table.row.actions.preparing') })
        .click();
      const preparingCard = page
        .getByRole('region', { name: msg('Features.dashboard.table.row.status.preparing') })
        .locator('article')
        .filter({ hasText: customerName });
      await expect(preparingCard).toHaveCount(1);
      await expect(preparingCard).toBeFocused();
    });

    await test.step('Collapse and persist the desktop sidebar', async () => {
      const sidebar = page.locator('#dashboard-sidebar');
      const avatar = sidebar.locator('[data-slot="user-avatar"]');
      const before = await requireBoundingBox(avatar);
      await page.getByRole('button', { name: msg('Components.sidebar.collapseSidebar') }).click();
      await expect(sidebar).toHaveAttribute('data-collapsed', 'true');
      await page.waitForTimeout(300);
      const after = await requireBoundingBox(avatar);
      expect(Math.abs(after.x - before.x)).toBeLessThanOrEqual(1);
      expect(Math.abs(after.y - before.y)).toBeLessThanOrEqual(1);
      expect(Math.abs(after.width - before.width)).toBeLessThanOrEqual(1);
      expect(Math.abs(after.height - before.height)).toBeLessThanOrEqual(1);

      await page.reload();
      await expect(sidebar).toHaveAttribute('data-collapsed', 'true');
      await page.getByRole('button', { name: msg('Components.sidebar.expandSidebar') }).click();
      await expect(sidebar).toHaveAttribute('data-collapsed', 'false');
      await page.waitForTimeout(300);
      const expanded = await requireBoundingBox(avatar);
      expect(Math.abs(expanded.x - before.x)).toBeLessThanOrEqual(1);
      expect(Math.abs(expanded.y - before.y)).toBeLessThanOrEqual(1);
    });

    await test.step('Log out from the sidebar account menu', async () => {
      await page.getByRole('button', { name: /Bob Brown/ }).click();
      await page.getByRole('menuitem', { name: msg('Features.auth.navigation.logout') }).click();
      await page.waitForURL('**/login', { timeout: 10000 });
      await expect(
        page.getByRole('button', { name: msg('Features.auth.login.submit') })
      ).toBeVisible();
    });
  });

  test('dashboard shell stays mounted across navigation', async ({ page }) => {
    await signIn(page, 'john.doe@example.com', 'AdminDemo2026');
    await page.waitForSelector('#dashboard-sidebar');

    await page.evaluate(() => {
      const markedWindow = window as Window & { __shellSidebar?: Element | null };
      markedWindow.__shellSidebar = document.querySelector('#dashboard-sidebar');
    });

    for (const [label, path] of [
      [msg('Components.sidebar.orders'), '/dashboard/orders'],
      [msg('Components.sidebar.customers'), '/dashboard/customers'],
      [msg('Components.sidebar.products'), '/dashboard/products'],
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

    await page.goto('/dashboard/orders');
    await expect(
      page.getByRole('heading', { name: msg('Features.dashboard.orders.title') })
    ).toBeVisible();
    const scrollMetrics = await page.evaluate(() => {
      const scroller = document.querySelector<HTMLElement>('[data-dashboard-scroll]');
      const sidebar = document.querySelector('#dashboard-sidebar');
      const account = document.querySelector('#dashboard-sidebar [data-slot="user-menu-trigger"]');
      if (!scroller || !sidebar || !account) return null;
      const spacer = document.createElement('div');
      spacer.style.height = '2000px';
      scroller.firstElementChild?.appendChild(spacer);
      scroller.scrollTop = 600;
      const sidebarRect = sidebar.getBoundingClientRect();
      const accountRect = account.getBoundingClientRect();
      const metrics = {
        windowScrollY: window.scrollY,
        scrollerTop: scroller.scrollTop,
        sidebarBottom: sidebarRect.bottom,
        accountBottom: accountRect.bottom,
        innerHeight: window.innerHeight,
      };
      spacer.remove();
      scroller.scrollTop = 0;
      return metrics;
    });
    if (!scrollMetrics) throw new Error('Expected dashboard scroll metrics');
    expect(scrollMetrics.windowScrollY).toBe(0);
    expect(scrollMetrics.scrollerTop).toBeGreaterThan(0);
    expect(scrollMetrics.sidebarBottom).toBeLessThanOrEqual(scrollMetrics.innerHeight + 1);
    expect(scrollMetrics.accountBottom).toBeLessThanOrEqual(scrollMetrics.innerHeight + 1);
  });

  test('unauthenticated user cannot access protected or retired routes', async ({ page }) => {
    for (const path of ['/dashboard', '/products', '/order', '/register', '/profile']) {
      await page.goto(path);
      await expect(page).toHaveURL(/\/login/);
    }
  });

  test('orders controls work from the keyboard', async ({ page }) => {
    await signIn(page, 'john.doe@example.com', 'AdminDemo2026');
    await page.goto('/dashboard/orders');
    await expect(
      page.getByRole('heading', { name: msg('Features.dashboard.orders.title') })
    ).toBeVisible();

    const orderSearch = page.getByRole('searchbox', {
      name: msgRegex('Features.dashboard.orders.searchPlaceholder'),
    });
    // Client shortcuts mount after hydration; retry until the listener responds.
    await expect
      .poll(
        async () => {
          await page.keyboard.press('Control+k');
          return orderSearch.evaluate((element) => element === document.activeElement);
        },
        { timeout: 10000 }
      )
      .toBe(true);
    await expect(orderSearch).toBeFocused();
    await page.keyboard.press('Alt+d');
    await expect(page).toHaveURL(/\/dashboard\/orders$/);
    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
    await page.keyboard.press('Alt+d');
    await page.waitForURL('**/dashboard', { timeout: 10000 });
    await page.keyboard.press('Alt+o');
    await page.waitForURL('**/dashboard/orders', { timeout: 10000 });

    const previousDay = page.getByRole('button', {
      name: msg('Features.dashboard.orders.previousDay'),
    });
    await previousDay.focus();
    await expect(previousDay).toBeFocused();
    await previousDay.press('Enter');
    await page.waitForURL(/\/dashboard\/orders\?date=\d{4}-\d{2}-\d{2}/, {
      timeout: 10000,
    });

    const today = page.getByRole('button', { name: msg('Features.dashboard.orders.today') });
    await today.focus();
    await today.press('Enter');
    await page.waitForURL('**/dashboard/orders', { timeout: 10000 });

    const chooseDay = page.getByRole('button', {
      name: msgRegex('Features.dashboard.orders.selectDay'),
    });
    await chooseDay.focus();
    await chooseDay.press('Enter');
    await closeLayerWithEscape(page, page.locator('[data-slot="calendar"]'));

    const listView = page.getByRole('button', { name: msg('Features.dashboard.orders.viewList') });
    await listView.focus();
    await listView.press('Enter');
    await expect(page.locator('article[data-layout="list"]').first()).toBeVisible();

    const gridView = page.getByRole('button', { name: msg('Features.dashboard.orders.viewGrid') });
    await gridView.focus();
    await gridView.press('Space');
    await expect(page.locator('article[data-layout="grid"]').first()).toBeVisible();

    const addFee = page
      .getByRole('button', { name: msg('Features.dashboard.table.row.actions.addDeliveryFee') })
      .first();
    await addFee.focus();
    await addFee.press('Enter');
    const dialog = page.getByRole('dialog');
    await closeLayerWithEscape(page, dialog);

    await page.goto('/dashboard/orders/new');
    const customerSearch = page.getByRole('combobox', {
      name: msg('Features.dashboard.intake.searchPlaceholder'),
    });
    await customerSearch.focus();
    await customerSearch.fill('Ja');
    await expect(page.getByRole('option', { name: /Jane Smith/ })).toBeVisible();
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
    await expect(
      page.getByRole('button', { name: msg('Features.dashboard.intake.change') })
    ).toBeVisible();

    await page
      .getByRole('radio', { name: msg('Features.dashboard.intake.delivery'), exact: true })
      .check({ force: true });
    const destination = page.getByRole('radiogroup', {
      name: msg('Features.dashboard.intake.deliveryDestination'),
    });
    await expect(destination.getByRole('radio', { name: /Av\. Siempre Viva 742/ })).toBeChecked();
    await expect(
      destination.getByRole('radio', {
        name: new RegExp(msg('Features.dashboard.intake.anotherAddress')),
      })
    ).toBeVisible();
    await expect(page.getByText(/Portón verde, tocar timbre 3/).first()).toBeVisible();
    await expect(
      page.getByLabel(msgRegex('Features.dashboard.intake.addressDirections'))
    ).toHaveCount(0);
    await destination
      .getByRole('radio', { name: new RegExp(msg('Features.dashboard.intake.anotherAddress')) })
      .check({ force: true });
    await expect(
      page.getByRole('checkbox', {
        name: msgRegex('Features.dashboard.intake.saveAddressToCustomer'),
      })
    ).toBeChecked();
  });

  test('dashboard overview info popovers work from the keyboard', async ({ page }) => {
    await signIn(page, 'john.doe@example.com', 'AdminDemo2026');
    await page.goto('/dashboard');
    await expect(
      page.getByRole('heading', { name: msg('Features.dashboard.overview.queue.title') })
    ).toBeVisible();

    const queueInfoLabel = msg('Features.dashboard.overview.queue.infoLabel');
    const queueInfo = page.getByRole('button', { name: queueInfoLabel });
    await queueInfo.focus();
    await queueInfo.press('Enter');
    let dialog = page.getByRole('dialog', { name: queueInfoLabel });
    await expect(dialog).toContainText(msg('Features.dashboard.overview.queue.details'));
    await closeLayerWithEscape(page, dialog);
    await expect(queueInfo).toBeFocused();

    const attentionInfoLabel = msg('Features.dashboard.overview.needsAttention.infoLabel');
    const attentionInfo = page.getByRole('button', { name: attentionInfoLabel });
    await attentionInfo.focus();
    await attentionInfo.press('Space');
    dialog = page.getByRole('dialog', { name: attentionInfoLabel });
    await expect(dialog).toContainText(msg('Features.dashboard.overview.needsAttention.details'));
    await closeLayerWithEscape(page, dialog);
    await expect(attentionInfo).toBeFocused();
  });

  test('accessibility keyboard navigation', async ({ page }) => {
    await page.goto('/login');
    const email = page.getByLabel(msg('Features.auth.login.emailLabel'));
    const password = page.getByLabel(msg('Features.auth.login.passwordLabel'), { exact: true });
    const submit = page
      .locator('form')
      .getByRole('button', { name: msg('Features.auth.login.submit') });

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

    // Dashboard shortcuts stay scoped to the operational shell.
    await page.keyboard.press('Alt+d');
    await expect(page).toHaveURL(/\/login/);
  });
});
