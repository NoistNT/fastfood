import type { VisualRouteDescriptor } from '@/e2e/helpers/visual';

import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { baselineFor, visualRoutes } from '@/e2e/helpers/visual';

const snapshotDirs = readdirSync('e2e/visual', { withFileTypes: true })
  .filter((entry) => entry.isDirectory() && entry.name.endsWith('.spec.ts-snapshots'))
  .map((entry) => join('e2e/visual', entry.name));

function hasSnapshot(name: string): boolean {
  const stem = name.replace(/\.png$/, '');
  return snapshotDirs.some((dir) => existsSync(join(dir, `${stem}-visual-linux.png`)));
}

function routeReadiness(route: VisualRouteDescriptor): string[] {
  return route.ready.map((check) => {
    if (check.kind === 'role') {
      return [
        check.role,
        check.messageKey,
        check.filterVisible ? 'visible' : null,
        check.first ? 'first' : null,
      ]
        .filter(Boolean)
        .join(':');
    }
    if (check.kind === 'text') {
      return ['text', check.messageKey, check.first ? 'first' : null].filter(Boolean).join(':');
    }
    return check.kind;
  });
}

describe('visual route catalogue', () => {
  it('keeps route paths and baseline names aligned with committed snapshots', () => {
    const expected = {
      dashboard: {
        path: '/dashboard',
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
        baselines: {
          desktop: { en: 'dashboard-orders.png', es: 'dark-es-dashboard-orders.png' },
          tablet: { en: 'dashboard-orders-tablet.png' },
          mobile: { en: 'dashboard-orders-mobile.png' },
        },
      },
      orderIntake: {
        path: '/dashboard/orders/new',
        baselines: {
          desktop: { en: 'order-intake.png', es: 'dark-es-order-intake.png' },
          mobile: { en: 'order-intake-mobile.png' },
        },
      },
      inventory: {
        path: '/dashboard/inventory',
        baselines: {
          desktop: { en: 'inventory-page.png', es: 'dark-es-inventory.png' },
          mobile: { en: 'inventory-mobile.png' },
        },
      },
      products: {
        path: '/dashboard/products',
        baselines: {
          desktop: { en: 'products-page.png' },
          mobile: { en: 'products-mobile.png' },
        },
      },
      customers: {
        path: '/dashboard/customers',
        baselines: {
          desktop: { en: 'customers-page.png' },
          mobile: { en: 'customers-mobile.png' },
        },
      },
      staff: {
        path: '/dashboard/staff',
        baselines: {
          desktop: { en: 'staff-page.png' },
          mobile: { en: 'staff-mobile.png' },
        },
      },
      reports: {
        path: '/dashboard/reports',
        baselines: {
          desktop: { en: 'reports-page.png', es: 'dark-es-reports.png' },
          mobile: { en: 'reports-page-mobile.png' },
        },
      },
      orderHistory: {
        path: '/dashboard/orders/history',
        baselines: {
          desktop: { en: 'order-history-page.png' },
          mobile: { en: 'order-history-mobile.png' },
        },
      },
      login: {
        path: '/login',
        baselines: {
          desktop: { en: 'login-page.png', es: 'login-page-dark-es.png' },
        },
      },
      componentsTest: {
        path: '/components-test',
        baselines: {
          tablet: { en: 'components-tablet.png' },
          mobile: { en: 'components-mobile.png' },
        },
      },
      componentsSkeletons: {
        path: '/components-test?fixture=skeletons',
        baselines: {
          desktop: { en: 'components-skeletons.png' },
          mobile: { en: 'components-skeletons-mobile.png' },
        },
      },
    };

    expect(
      Object.fromEntries(
        Object.entries(visualRoutes).map(([key, route]) => [
          key,
          { path: route.path, baselines: route.baselines },
        ])
      )
    ).toEqual(expected);

    for (const [key, route] of Object.entries(visualRoutes)) {
      expect(route.path.startsWith('/'), `${key} path must be absolute`).toBe(true);
      for (const [viewport, locales] of Object.entries(route.baselines)) {
        for (const [locale, name] of Object.entries(locales ?? {})) {
          expect(name, `${key} ${viewport}/${locale}`).toMatch(/^[a-z0-9-]+\.png$/);
          expect(hasSnapshot(name as string), `${key}: missing snapshot ${name}`).toBe(true);
        }
      }
    }

    const names = Object.values(visualRoutes).flatMap((route) =>
      Object.values(route.baselines).flatMap((locales) => Object.values(locales ?? {}))
    );
    expect(new Set(names).size).toBe(names.length);
  });

  it('declares a concrete readiness contract for each route', () => {
    const expectedReadiness = {
      dashboard: ['main', 'heading:Features.dashboard.overview.queue.title:visible:first'],
      orders: ['main', 'heading:Features.dashboard.orders.title'],
      orderIntake: [
        'main',
        'heading:Features.dashboard.intake.title',
        'button:Features.dashboard.intake.addItem',
      ],
      inventory: ['main', 'searchbox:Features.dashboard.inventory.inventoryTable.search'],
      products: ['main'],
      customers: ['main'],
      staff: ['main'],
      reports: [
        'main',
        'button:Features.dashboard.reports.revenueChart.periods.30d',
        'text:Features.dashboard.reports.summary.title',
        'text:Features.dashboard.reports.forecast.projected',
      ],
      orderHistory: [
        'main',
        'heading:Features.dashboard.orderHistory.title',
        'heading:Features.dashboard.orderHistory.payoutTitle',
      ],
      login: ['domcontentloaded', 'main'],
      componentsTest: ['domcontentloaded'],
      componentsSkeletons: ['domcontentloaded', 'heading:ComponentsTest.skeletons.title'],
    };

    expect(
      Object.fromEntries(
        Object.entries(visualRoutes).map(([key, route]) => [key, routeReadiness(route)])
      )
    ).toEqual(expectedReadiness);
  });

  it('resolves baselines by viewport and locale and rejects missing ones', () => {
    expect(baselineFor(visualRoutes.dashboard, 'desktop')).toBe('dashboard-overview.png');
    expect(baselineFor(visualRoutes.dashboard, 'desktop', 'es')).toBe(
      'dark-es-dashboard-overview.png'
    );
    expect(baselineFor(visualRoutes.reports, 'mobile')).toBe('reports-page-mobile.png');
    expect(() => baselineFor(visualRoutes.dashboard, 'tablet', 'es')).toThrow(
      /No visual baseline for \/dashboard \(tablet\/es\)/
    );
  });
});
