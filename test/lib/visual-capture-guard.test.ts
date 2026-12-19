import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

const VISUAL_SPECS = [
  'e2e/visual/components.spec.ts',
  'e2e/visual/dashboard.spec.ts',
  'e2e/visual/theme-locale.spec.ts',
];

function readRepoFile(path: string): string {
  return readFileSync(path, 'utf8');
}

describe('visual capture guardrails', () => {
  it.each(VISUAL_SPECS)('%s captures page screenshots through appFrame', (spec) => {
    const source = readRepoFile(spec);

    expect(source).toMatch(/import\s*\{\s*appFrame\s*\}\s*from\s*['"]@\/e2e\/helpers\/visual['"]/);
    expect(source).toMatch(/expect\(\s*appFrame\(page\)\s*\)\.toHaveScreenshot\(/);
    expect(source).not.toMatch(/page\s*\.locator\(\s*['"]main['"]\s*\)\s*\.toHaveScreenshot\(/);
    expect(source).not.toMatch(/expect\(\s*page\s*\)\.toHaveScreenshot\(/);
    expect(source).not.toMatch(/\bpage\.screenshot\(/);
  });

  it('appFrame targets the root app scroll wrapper', () => {
    const helper = readRepoFile('e2e/helpers/visual.ts');

    expect(helper).toMatch(/page\s*\.locator\(\s*['"]\[data-app-scroll\]['"]\s*\)/);
  });

  it('root layout exposes data-app-scroll on the scroll wrapper', () => {
    const layout = readRepoFile('app/layout.tsx');
    const wrapper = layout.match(/<div\b[^>]*\bdata-app-scroll\b[^>]*>/s)?.[0] ?? '';

    expect(wrapper).not.toBe('');
    expect(wrapper).toContain('overflow-y-auto');
  });
});
