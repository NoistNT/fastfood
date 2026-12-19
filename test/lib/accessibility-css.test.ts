import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

import { buttonVariants } from '@/modules/core/ui/utils-button';

function read(path: string): string {
  return readFileSync(path, 'utf8');
}

describe('landmark and accessibility CSS structure', () => {
  it('keeps the skip target as the content landmark, not the shell', () => {
    const rootLayout = read('app/layout.tsx');
    const dashboardLayout = read('app/dashboard/layout.tsx');

    expect(rootLayout).not.toMatch(/<main\b/);
    expect(rootLayout).toMatch(
      /<DemoBanner \/>[\s\S]*relative min-h-0 flex-1 overflow-y-auto[\s\S]*<SkipToContent \/>/
    );
    expect(dashboardLayout).toMatch(
      /<main[\s\S]*id="main-content"[\s\S]*tabIndex=\{-1\}[\s\S]*data-dashboard-scroll/
    );
    expect(dashboardLayout.indexOf('<DashboardSidebar />')).toBeLessThan(
      dashboardLayout.lastIndexOf('id="main-content"')
    );
    expect(dashboardLayout.indexOf('<DashboardHeader />')).toBeLessThan(
      dashboardLayout.lastIndexOf('id="main-content"')
    );
    for (const authPage of [
      'app/login/page.tsx',
      'app/forgot-password/page.tsx',
      'app/reset-password/page.tsx',
    ]) {
      expect(read(authPage)).toMatch(/id="main-content"/);
    }
  });

  it('uses the documented 2px/3px focus grammar on buttons', () => {
    const variants = buttonVariants();
    expect(variants).not.toContain('focus-visible:outline-hidden');
    expect(variants).not.toContain('focus-visible:ring-1');
    expect(variants).toContain('focus-visible:outline-[3px]');
    expect(variants).toContain('focus-visible:outline-ring');
  });

  it('extends coarse-pointer targets to shared form, nav, menu, link, and toast controls', () => {
    const css = read('app/globals.css');
    const coarseStart = css.indexOf('@media (pointer: coarse)');
    const coarse = css.slice(coarseStart);
    expect(coarse).toMatch(/\[role='menuitem'\]/);
    expect(coarse).toMatch(/\[role='menuitemradio'\]/);
    expect(coarse).toMatch(/label:has\(> input\[type='radio'\]\)/);
    expect(coarse).toMatch(/label:has\(\[data-slot='switch'\]\)/);
    expect(coarse).toMatch(/a\[href\^='tel:'\]/);
    expect(coarse).toMatch(/\[data-slot='toast-close'\][\s\S]*opacity: 1/);
    expect(coarse).toMatch(/\[data-slot='input'\]/);
  });
});
