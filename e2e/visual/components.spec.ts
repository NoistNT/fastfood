import type { Page } from '@playwright/test';

import { test, expect } from '@playwright/test';

import { isE2EDatabaseEnabled, VISUAL_FIXED_NOW } from '@/e2e/environment';
import { msg } from '@/e2e/helpers/i18n';
import {
  appFrame,
  baselineFor,
  gotoVisualRoute,
  visualRoutes,
  waitForRouteReady,
} from '@/e2e/helpers/visual';

const SECTION_BASELINES = [
  ['cards', 'cards'],
  ['forms', 'forms'],
  ['forms-selection', 'forms-selection'],
  ['forms-toggles', 'forms-toggles'],
  ['forms-validation', 'forms-validation'],
  ['data-display', 'data'],
  ['overlays', 'overlays'],
  ['misc', 'misc'],
] as const;

async function expectSectionBaseline(page: Page, testId: string, name: string) {
  const section = page.getByTestId(testId);
  const viewport = page.viewportSize();
  const box = await section.boundingBox();
  const expandedHeight =
    viewport && box ? Math.max(viewport.height, Math.ceil(box.height) + 120) : null;
  if (viewport && expandedHeight && expandedHeight > viewport.height) {
    await page.setViewportSize({ width: viewport.width, height: expandedHeight });
  }
  await section.scrollIntoViewIfNeeded();
  await expect(section).toHaveScreenshot(name);
  if (viewport && expandedHeight && expandedHeight > viewport.height) {
    await page.setViewportSize(viewport);
  }
}

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(VISUAL_FIXED_NOW);
});

test.describe('Login Visual Regression', () => {
  // The visual project ships an admin storage state; the login page baseline
  // must render logged out.
  test.use({ storageState: { cookies: [], origins: [] } });

  test('login page matches baseline', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await gotoVisualRoute(page, visualRoutes.login);

    await expect(appFrame(page)).toHaveScreenshot(baselineFor(visualRoutes.login, 'desktop'));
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
    await gotoVisualRoute(page, visualRoutes.componentsSkeletons);
    await expect(appFrame(page)).toHaveScreenshot(
      baselineFor(visualRoutes.componentsSkeletons, 'desktop')
    );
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
    await waitForRouteReady(page, visualRoutes.componentsSkeletons);
    await expect(appFrame(page)).toHaveScreenshot(
      baselineFor(visualRoutes.componentsSkeletons, 'mobile')
    );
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

  test('component fixture matches desktop baseline and section states', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await gotoVisualRoute(page, visualRoutes.componentsTest);
    await expect(appFrame(page)).toHaveScreenshot(
      baselineFor(visualRoutes.componentsTest, 'desktop')
    );

    for (const [testId, name] of SECTION_BASELINES) {
      await expectSectionBaseline(page, testId, `components-section-${name}.png`);
    }
  });

  test('responsive design - tablet and mobile', async ({ page }) => {
    await page.setViewportSize({ width: 768, height: 1024 });
    await gotoVisualRoute(page, visualRoutes.componentsTest);
    await expect(appFrame(page)).toHaveScreenshot(
      baselineFor(visualRoutes.componentsTest, 'tablet')
    );
    await expectSectionBaseline(page, 'forms', 'components-section-forms-tablet.png');

    await page.setViewportSize({ width: 375, height: 667 });
    await page.reload();
    await waitForRouteReady(page, visualRoutes.componentsTest);
    await expect(appFrame(page)).toHaveScreenshot(
      baselineFor(visualRoutes.componentsTest, 'mobile')
    );
    await expectSectionBaseline(page, 'forms', 'components-section-forms-mobile.png');

    await page.setViewportSize({ width: 390, height: 844 });
    await page.reload();
    await waitForRouteReady(page, visualRoutes.componentsTest);
    await expect(appFrame(page)).toHaveScreenshot(
      baselineFor(visualRoutes.componentsTest, 'mobileNarrow')
    );
    await expectSectionBaseline(page, 'forms', 'components-section-forms-390.png');

    await page.setViewportSize({ width: 320, height: 640 });
    await page.reload();
    await waitForRouteReady(page, visualRoutes.componentsTest);
    await expect(appFrame(page)).toHaveScreenshot(
      baselineFor(visualRoutes.componentsTest, 'mobileSmall')
    );
    await expectSectionBaseline(page, 'forms', 'components-section-forms-320.png');
    await expectSectionBaseline(page, 'data-display', 'components-section-data-320.png');
  });

  test.describe('dark theme', () => {
    test.use({ colorScheme: 'dark' });

    test('component sections match dark baselines', async ({ page }) => {
      await page.setViewportSize({ width: 1280, height: 720 });
      await gotoVisualRoute(page, visualRoutes.componentsTest);
      await expect(page.locator('html')).toHaveClass(/dark/);

      for (const [testId, name] of SECTION_BASELINES) {
        await expectSectionBaseline(page, testId, `components-section-${name}-dark.png`);
      }
    });
  });
});
