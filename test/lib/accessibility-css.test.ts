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

    expect(rootLayout).not.toMatch(/<main[\s>]/);
    expect(rootLayout).toContain('<SkipToContent />');
    expect(rootLayout).toContain('<DemoBanner />');
    expect(rootLayout.indexOf('<SkipToContent />')).toBeLessThan(rootLayout.indexOf('<Toaster />'));
    expect(dashboardLayout).toMatch(/<main[\s\S]*?id="main-content"[\s\S]*?tabIndex=\{-1\}/);
    expect(dashboardLayout).toContain('data-dashboard-scroll');
  });

  it('uses the documented 2px/3px focus grammar on buttons', () => {
    const variants = buttonVariants();
    expect(variants).not.toContain('focus-visible:outline-hidden');
    expect(variants).not.toContain('focus-visible:ring-1');
    expect(variants).toContain('focus-visible:outline-[3px]');
    expect(variants).toContain('focus-visible:outline-ring');
  });

  it('keeps the solid transition and outlined blocker card-action sizes', () => {
    const transition = buttonVariants({ variant: 'default', size: 'card-action' });
    expect(transition).toContain('bg-primary');
    expect(transition).toContain('h-9');
    expect(transition).toContain('text-sm');
    expect(transition).toContain('rounded-sm');
    expect(transition).not.toMatch(/(?:^|\s)border(?:\s|$)/);
    expect(transition).not.toContain('disabled:opacity-50');
    const blocker = buttonVariants({ variant: 'advance-blocker', size: 'card-action' });
    expect(blocker).toContain('border-border');
    expect(blocker).toContain('bg-transparent');
    expect(blocker).toContain('text-link');
    expect(blocker).toContain('h-9');
    const compact = buttonVariants({ size: 'icon-compact' });
    expect(compact).toContain('size-[1.625rem]');
    expect(compact).toContain('[&_svg]:size-[0.9375rem]');
  });

  it('extends coarse-pointer targets to shared form, nav, menu, link, and toast controls', () => {
    const css = read('app/globals.css');
    const coarseStart = css.indexOf('@media (pointer: coarse)');
    const coarse = css.slice(coarseStart);
    expect(coarse).toMatch(/\[role='menuitem'\]/);
    expect(coarse).toMatch(/\[role='menuitemradio'\]/);
    expect(coarse).toMatch(/label:has\(> input\[type='radio'\]\)/);
    expect(coarse).toMatch(/label:has\(\[data-slot='switch'\]\)/);
    expect(coarse).toMatch(/\[data-slot='checkbox'\] \+ label/);
    expect(coarse).toMatch(/a\[href\^='tel:'\]/);
    expect(coarse).toMatch(/a\[data-slot='auth-link'\]/);
    expect(coarse).toMatch(/\[data-slot='inline-link'\]/);
    expect(coarse).toMatch(/a\[data-slot='badge'\]/);
    expect(coarse).toMatch(/\[data-slot='toast-close'\][\s\S]*opacity: 1/);
    expect(coarse).toMatch(/\[data-slot='input'\]/);
    expect(coarse).toMatch(/\[data-slot='select'\]/);
    expect(coarse).toMatch(/\[role='option'\]/);
    expect(coarse).toMatch(/\[data-size='icon-compact'\]/);
    expect(coarse).toMatch(/nav a:not\(\.flex\)/);
  });
});
