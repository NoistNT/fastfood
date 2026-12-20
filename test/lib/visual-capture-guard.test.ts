import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

function visualSpecFiles(dir = 'e2e/visual'): string[] {
  return readdirSync(dir)
    .filter((name) => name.endsWith('.spec.ts'))
    .sort()
    .map((name) => join(dir, name));
}

const visualSpecs = visualSpecFiles();

function readRepoFile(path: string): string {
  return readFileSync(path, 'utf8');
}

function screenshotTargets(source: string): string[] {
  return source
    .split('\n')
    .filter((line) => line.includes('.toHaveScreenshot('))
    .map((line) => {
      const match = line.trim().match(/^await expect\((.+)\)\.toHaveScreenshot\(/);
      if (!match) throw new Error(`Unexpected screenshot call shape: ${line.trim()}`);
      return match[1];
    });
}

describe('visual capture guardrails', () => {
  it.each(visualSpecs)('%s captures page screenshots through appFrame', (spec) => {
    const source = readRepoFile(spec);
    const targets = screenshotTargets(source);

    expect(source).toMatch(
      /import\s*\{[^}]*\bappFrame\b[^}]*\}\s*from\s*['"]@\/e2e\/helpers\/visual['"]/s
    );
    expect(targets).toContain('appFrame(page)');
    expect(
      targets.filter((target) => /\bpage\b/.test(target) && target !== 'appFrame(page)')
    ).toEqual([]);
    expect(source).not.toMatch(
      /page\s*\.locator\(\s*['"]main['"]\s*\)\s*\)?\s*\.toHaveScreenshot\(/
    );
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
