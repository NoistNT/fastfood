import { test, expect } from '@playwright/test';

import { isE2EDatabaseEnabled, VISUAL_FIXED_NOW } from '@/e2e/environment';
import { msg } from '@/e2e/helpers/i18n';
import { appFrame } from '@/e2e/helpers/visual';

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(VISUAL_FIXED_NOW);
});

test.describe('Login Visual Regression', () => {
  // The visual project ships an admin storage state; the login page baseline
  // must render logged out.
  test.use({ storageState: { cookies: [], origins: [] } });

  test('login page matches baseline', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto('/login');
    await page.waitForLoadState('domcontentloaded');

    await expect(appFrame(page)).toHaveScreenshot('login-page.png');
  });
});

test.describe('Component Visual Regression', () => {
  // /components-test is behind the operations sign-in, so screenshots need the
  // seeded database. Run with E2E_DB_URL against a seeded server.
  test.skip(!isE2EDatabaseEnabled('explicit'), 'Requires seeded database (E2E_DB_URL)');

  test('loading skeletons fixture matches baselines', async ({ page }) => {
    const expectSectionBaseline = async (heading: string, name: string) => {
      const section = page.locator('section').filter({
        has: page.getByRole('heading', { name: heading, exact: true }),
      });
      await section.scrollIntoViewIfNeeded();
      await expect(section).toHaveScreenshot(name);
    };

    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto('/components-test?fixture=skeletons');
    await page.waitForLoadState('domcontentloaded');
    await expect(
      page.getByRole('heading', { name: msg('ComponentsTest.skeletons.title') })
    ).toBeVisible();
    await expect(appFrame(page)).toHaveScreenshot('components-skeletons.png');
    await expectSectionBaseline(
      msg('Features.dashboard.customers.title'),
      'components-skeletons-customers.png'
    );
    await expectSectionBaseline(
      msg('ComponentsTest.skeletons.sections.customerDetail'),
      'components-skeletons-customer-detail.png'
    );
    await expectSectionBaseline(
      msg('Features.dashboard.staff.title'),
      'components-skeletons-staff.png'
    );

    await page.setViewportSize({ width: 375, height: 667 });
    await page.reload();
    await page.waitForLoadState('domcontentloaded');
    await expect(appFrame(page)).toHaveScreenshot('components-skeletons-mobile.png');
    await expectSectionBaseline(
      msg('Features.dashboard.customers.title'),
      'components-skeletons-customers-mobile.png'
    );
    await expectSectionBaseline(
      msg('ComponentsTest.skeletons.sections.customerDetail'),
      'components-skeletons-customer-detail-mobile.png'
    );
    await expectSectionBaseline(
      msg('Features.dashboard.staff.title'),
      'components-skeletons-staff-mobile.png'
    );
  });

  test('responsive design - tablet and mobile', async ({ page }) => {
    await page.setViewportSize({ width: 768, height: 1024 });
    await page.goto('/components-test');
    await page.waitForLoadState('domcontentloaded');
    await expect(appFrame(page)).toHaveScreenshot('components-tablet.png');

    await page.setViewportSize({ width: 375, height: 667 });
    await page.reload();
    await page.waitForLoadState('domcontentloaded');
    await expect(appFrame(page)).toHaveScreenshot('components-mobile.png');
  });
});
