import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

describe('font theme wiring', () => {
  const globalsCss = readFileSync('app/globals.css', 'utf8');
  const layout = readFileSync('app/layout.tsx', 'utf8');

  it('inlines font-family tokens that reference next/font CSS variables', () => {
    const inlineTheme = globalsCss.match(/@theme\s+inline\s*\{([^}]*)\}/)?.[1] ?? '';
    expect(inlineTheme).toMatch(/--font-sans:\s*var\(--font-inter\),/);
    expect(inlineTheme).toMatch(/--font-mono:\s*var\(--font-jetbrains-mono\),/);
    expect(inlineTheme).toMatch(/ui-sans-serif, system-ui/);
    expect(inlineTheme).toMatch(/ui-monospace, 'SFMono-Regular', Menlo, Consolas, monospace/);

    const plainThemes = [...globalsCss.matchAll(/@theme\s*\{([^}]*)\}/g)].map((match) => match[1]);
    for (const block of plainThemes) {
      expect(block).not.toMatch(/--font-(?:sans|mono):/);
    }
  });

  it('exposes both next/font variables from the root layout body', () => {
    expect(layout).toMatch(/variable:\s*'--font-inter'/);
    expect(layout).toMatch(/variable:\s*'--font-jetbrains-mono'/);
    expect(layout).toMatch(/fontSans\.variable/);
    expect(layout).toMatch(/fontMono\.variable/);
  });
});
