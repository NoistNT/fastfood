import type { Page } from '@playwright/test';
import type { MessageKey } from '@/e2e/helpers/i18n';

import { expect } from '@playwright/test';

import { msg } from '@/e2e/helpers/i18n';

export type VisualViewport = 'desktop' | 'tablet' | 'mobile';
export type VisualLocale = 'en' | 'es';

export type ReadinessCheck =
  | { kind: 'main' }
  | { kind: 'domcontentloaded' }
  | {
      kind: 'role';
      role: 'heading' | 'button' | 'searchbox';
      messageKey: MessageKey;
      filterVisible?: boolean;
      first?: boolean;
    }
  | {
      kind: 'text';
      messageKey: MessageKey;
      first?: boolean;
    };

export interface VisualRouteDescriptor {
  path: string;
  ready: readonly ReadinessCheck[];
  baselines: Partial<Record<VisualViewport, Partial<Record<VisualLocale, string>>>>;
}

/**
 * Authenticated and public routes captured by the visual specs. Each descriptor
 * owns the path, the readiness contract every capture must satisfy (localized
 * through messages), and the committed baseline names per viewport/locale.
 */
export const visualRoutes = {
  dashboard: {
    path: '/dashboard',
    ready: [
      { kind: 'main' },
      {
        kind: 'role',
        role: 'heading',
        messageKey: 'Features.dashboard.overview.queue.title',
        filterVisible: true,
        first: true,
      },
    ],
    baselines: {
      desktop: {
        en: 'dashboard-overview.png',
        es: 'dark-es-dashboard-overview.png',
      },
      tablet: { en: 'dashboard-tablet.png' },
      mobile: { en: 'dashboard-mobile.png' },
    },
  },
  orders: {
    path: '/dashboard/orders',
    ready: [
      { kind: 'main' },
      { kind: 'role', role: 'heading', messageKey: 'Features.dashboard.orders.title' },
    ],
    baselines: {
      desktop: { en: 'dashboard-orders.png', es: 'dark-es-dashboard-orders.png' },
      tablet: { en: 'dashboard-orders-tablet.png' },
      mobile: { en: 'dashboard-orders-mobile.png' },
    },
  },
  orderIntake: {
    path: '/dashboard/orders/new',
    ready: [
      { kind: 'main' },
      { kind: 'role', role: 'heading', messageKey: 'Features.dashboard.intake.title' },
      { kind: 'role', role: 'button', messageKey: 'Features.dashboard.intake.addItem' },
    ],
    baselines: {
      desktop: { en: 'order-intake.png', es: 'dark-es-order-intake.png' },
      mobile: { en: 'order-intake-mobile.png' },
    },
  },
  inventory: {
    path: '/dashboard/inventory',
    ready: [
      { kind: 'main' },
      {
        kind: 'role',
        role: 'searchbox',
        messageKey: 'Features.dashboard.inventory.inventoryTable.search',
      },
    ],
    baselines: {
      desktop: { en: 'inventory-page.png', es: 'dark-es-inventory.png' },
      mobile: { en: 'inventory-mobile.png' },
    },
  },
  products: {
    path: '/dashboard/products',
    ready: [{ kind: 'main' }],
    baselines: {
      desktop: { en: 'products-page.png' },
      mobile: { en: 'products-mobile.png' },
    },
  },
  customers: {
    path: '/dashboard/customers',
    ready: [{ kind: 'main' }],
    baselines: {
      desktop: { en: 'customers-page.png' },
      mobile: { en: 'customers-mobile.png' },
    },
  },
  staff: {
    path: '/dashboard/staff',
    ready: [{ kind: 'main' }],
    baselines: {
      desktop: { en: 'staff-page.png' },
      mobile: { en: 'staff-mobile.png' },
    },
  },
  reports: {
    path: '/dashboard/reports',
    ready: [
      { kind: 'main' },
      {
        kind: 'role',
        role: 'button',
        messageKey: 'Features.dashboard.reports.revenueChart.periods.30d',
      },
      { kind: 'text', messageKey: 'Features.dashboard.reports.summary.title' },
      { kind: 'text', messageKey: 'Features.dashboard.reports.forecast.projected' },
    ],
    baselines: {
      desktop: { en: 'reports-page.png', es: 'dark-es-reports.png' },
      mobile: { en: 'reports-page-mobile.png' },
    },
  },
  orderHistory: {
    path: '/dashboard/orders/history',
    ready: [
      { kind: 'main' },
      { kind: 'role', role: 'heading', messageKey: 'Features.dashboard.orderHistory.title' },
      {
        kind: 'role',
        role: 'heading',
        messageKey: 'Features.dashboard.orderHistory.payoutTitle',
      },
    ],
    baselines: {
      desktop: { en: 'order-history-page.png' },
      mobile: { en: 'order-history-mobile.png' },
    },
  },
  login: {
    path: '/login',
    ready: [{ kind: 'domcontentloaded' }, { kind: 'main' }],
    baselines: {
      desktop: { en: 'login-page.png', es: 'login-page-dark-es.png' },
    },
  },
  componentsTest: {
    path: '/components-test',
    ready: [{ kind: 'domcontentloaded' }],
    baselines: {
      tablet: { en: 'components-tablet.png' },
      mobile: { en: 'components-mobile.png' },
    },
  },
  componentsSkeletons: {
    path: '/components-test?fixture=skeletons',
    ready: [
      { kind: 'domcontentloaded' },
      { kind: 'role', role: 'heading', messageKey: 'ComponentsTest.skeletons.title' },
    ],
    baselines: {
      desktop: { en: 'components-skeletons.png' },
      mobile: { en: 'components-skeletons-mobile.png' },
    },
  },
} as const satisfies Record<string, VisualRouteDescriptor>;

/**
 * Root scroll frame below the demo banner. Page baselines capture this frame
 * instead of `<main>` so screenshots keep full-shell geometry (sidebar,
 * header, content) now that `<main>` wraps only per-route content.
 */
export function appFrame(page: Page) {
  return page.locator('[data-app-scroll]');
}

export function baselineFor(
  route: VisualRouteDescriptor,
  viewport: VisualViewport,
  locale: VisualLocale = 'en'
): string {
  const name = route.baselines[viewport]?.[locale];
  if (!name) {
    throw new Error(`No visual baseline for ${route.path} (${viewport}/${locale})`);
  }
  return name;
}

export async function waitForRouteReady(
  page: Page,
  route: Pick<VisualRouteDescriptor, 'path' | 'ready'>,
  locale: VisualLocale = 'en'
): Promise<void> {
  for (const check of route.ready) {
    if (check.kind === 'main') {
      await page.waitForSelector('main', { timeout: 10000 });
    } else if (check.kind === 'domcontentloaded') {
      await page.waitForLoadState('domcontentloaded');
    } else if (check.kind === 'role') {
      const locator = page.getByRole(check.role, {
        name: msg(check.messageKey, undefined, locale),
      });
      const filtered = check.filterVisible ? locator.filter({ visible: true }) : locator;
      await expect(check.first ? filtered.first() : filtered).toBeVisible({ timeout: 10000 });
    } else {
      const locator = page.getByText(msg(check.messageKey, undefined, locale));
      await expect(check.first ? locator.first() : locator).toBeVisible({ timeout: 10000 });
    }
  }
}

export async function gotoVisualRoute(
  page: Page,
  route: Pick<VisualRouteDescriptor, 'path' | 'ready'>,
  locale: VisualLocale = 'en'
): Promise<void> {
  await page.goto(route.path);
  await waitForRouteReady(page, route, locale);
}
