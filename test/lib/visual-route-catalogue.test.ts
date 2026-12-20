import type { Page } from '@playwright/test';
import type { VisualRouteDescriptor } from '@/e2e/helpers/visual';

import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import {
  baselineFor,
  darkThemeVisualRoutes,
  gotoVisualRoute,
  visualRoutes,
  waitForRouteReady,
} from '@/e2e/helpers/visual';
import en from '@/messages/en.json';
import es from '@/messages/es.json';

const snapshotDirs = readdirSync('e2e/visual', { withFileTypes: true })
  .filter((entry) => entry.isDirectory() && entry.name.endsWith('.spec.ts-snapshots'))
  .map((entry) => join('e2e/visual', entry.name));

function hasSnapshot(name: string): boolean {
  const stem = name.replace(/\.png$/, '');
  return snapshotDirs.some((dir) => existsSync(join(dir, `${stem}-visual-linux.png`)));
}

type RecordedEvent = Record<string, unknown>;

function createFakePage(): { page: Page; events: RecordedEvent[] } {
  const events: RecordedEvent[] = [];
  const createLocator = () => {
    const locator = {
      filter: (options: Record<string, unknown>) => {
        events.push({ op: 'filter', options });
        return locator;
      },
      first: () => {
        events.push({ op: 'first' });
        return locator;
      },
      waitFor: async (options: Record<string, unknown>) => {
        events.push({ op: 'waitFor', options });
      },
    };
    return locator;
  };
  const page = {
    goto: async (path: string) => {
      events.push({ op: 'goto', path });
    },
    waitForSelector: async (selector: string, options?: Record<string, unknown>) => {
      events.push({ op: 'waitForSelector', selector, options });
    },
    waitForLoadState: async (state: string) => {
      events.push({ op: 'waitForLoadState', state });
    },
    getByRole: (role: string, options: Record<string, unknown>) => {
      events.push({ op: 'getByRole', role, options });
      return createLocator();
    },
    getByText: (text: string) => {
      events.push({ op: 'getByText', text });
      return createLocator();
    },
  };
  return { page: page as unknown as Page, events };
}

function routeBaselines(route: VisualRouteDescriptor): string[] {
  return Object.values(route.baselines).flatMap((locales) => Object.values(locales ?? {}));
}

describe('visual route catalogue', () => {
  it('declares unique absolute paths and baselines backed by committed snapshots', () => {
    for (const [key, route] of Object.entries(visualRoutes)) {
      expect(route.path.startsWith('/'), `${key} path must be absolute`).toBe(true);
      expect(route.ready.length, `${key} readiness contract`).toBeGreaterThan(0);
      expect(Object.keys(route.baselines).length, `${key} baselines`).toBeGreaterThan(0);

      for (const [viewport, locales] of Object.entries(route.baselines)) {
        for (const [locale, name] of Object.entries(locales ?? {})) {
          expect(name, `${key} ${viewport}/${locale}`).toMatch(/^[a-z0-9-]+\.png$/);
          expect(hasSnapshot(name as string), `${key}: missing snapshot ${name}`).toBe(true);
        }
      }
    }

    const paths = Object.values(visualRoutes).map((route) => route.path);
    expect(new Set(paths).size).toBe(paths.length);

    const names = Object.values(visualRoutes).flatMap(routeBaselines);
    expect(new Set(names).size).toBe(names.length);
  });

  it('keeps the dark/es capture list aligned with desktop Spanish baselines', () => {
    const routes: VisualRouteDescriptor[] = Object.values(visualRoutes);
    const darkDashboardRoutes = routes.filter(
      (route) => route.path !== visualRoutes.login.path && route.baselines.desktop?.es
    );

    expect(darkThemeVisualRoutes.every((route) => route.baselines.desktop?.es)).toBe(true);
    expect(darkThemeVisualRoutes.map((route) => route.path).sort()).toEqual(
      darkDashboardRoutes.map((route) => route.path).sort()
    );
  });

  it('navigates and waits for localized readiness checks in order', async () => {
    const inventory = createFakePage();
    await gotoVisualRoute(inventory.page, visualRoutes.inventory, 'es');
    expect(inventory.events).toEqual([
      { op: 'goto', path: '/dashboard/inventory' },
      { op: 'waitForSelector', selector: 'main', options: { timeout: 10000 } },
      {
        op: 'getByRole',
        role: 'searchbox',
        options: { name: es.Features.dashboard.inventory.inventoryTable.search },
      },
      { op: 'waitFor', options: { state: 'visible', timeout: 10000 } },
    ]);

    const overview = createFakePage();
    await waitForRouteReady(overview.page, visualRoutes.dashboard);
    expect(overview.events).toEqual([
      { op: 'waitForSelector', selector: 'main', options: { timeout: 10000 } },
      {
        op: 'getByRole',
        role: 'heading',
        options: { name: en.Features.dashboard.overview.queue.title },
      },
      { op: 'filter', options: { visible: true } },
      { op: 'first' },
      { op: 'waitFor', options: { state: 'visible', timeout: 10000 } },
    ]);

    const reports = createFakePage();
    await waitForRouteReady(reports.page, visualRoutes.reports, 'es');
    expect(reports.events).toEqual([
      { op: 'waitForSelector', selector: 'main', options: { timeout: 10000 } },
      {
        op: 'getByRole',
        role: 'button',
        options: { name: es.Features.dashboard.reports.revenueChart.periods['30d'] },
      },
      { op: 'waitFor', options: { state: 'visible', timeout: 10000 } },
      { op: 'getByText', text: es.Features.dashboard.reports.summary.title },
      { op: 'waitFor', options: { state: 'visible', timeout: 10000 } },
      { op: 'getByText', text: es.Features.dashboard.reports.forecast.projected },
      { op: 'waitFor', options: { state: 'visible', timeout: 10000 } },
    ]);

    const login = createFakePage();
    await waitForRouteReady(login.page, visualRoutes.login);
    expect(login.events).toEqual([
      { op: 'waitForLoadState', state: 'domcontentloaded' },
      { op: 'waitForSelector', selector: 'main', options: { timeout: 10000 } },
    ]);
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
