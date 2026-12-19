import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

function stripCssComments(css: string): string {
  return css.replace(/\/\*[\s\S]*?\*\//g, '');
}

function collectThemeBlocks(css: string, inline: boolean): string[] {
  const blocks: string[] = [];
  for (const match of css.matchAll(/@theme\s*(inline\s*)?\{/g)) {
    if (Boolean(match[1]) !== inline) continue;
    const open = (match.index ?? 0) + match[0].length - 1;
    let depth = 0;
    for (let index = open; index < css.length; index += 1) {
      if (css[index] === '{') depth += 1;
      if (css[index] === '}') {
        depth -= 1;
        if (depth === 0) {
          blocks.push(css.slice(open + 1, index));
          break;
        }
      }
    }
  }
  return blocks;
}

describe('font theme wiring', () => {
  it('inlines font-family tokens that reference next/font CSS variables', () => {
    const globalsCss = stripCssComments(readFileSync('app/globals.css', 'utf8'));
    const inlineThemes = collectThemeBlocks(globalsCss, true).join('\n');
    expect(inlineThemes).toMatch(/--font-sans:\s*var\(--font-inter\),/);
    expect(inlineThemes).toMatch(/--font-mono:\s*var\(--font-jetbrains-mono\),/);
    expect(inlineThemes).toMatch(/--font-sans:[^;]*ui-sans-serif[^;]*sans-serif;/);
    expect(inlineThemes).toMatch(/--font-mono:[^;]*ui-monospace[^;]*monospace;/);

    for (const block of collectThemeBlocks(globalsCss, false)) {
      expect(block).not.toMatch(/--font-(?:sans|mono)\s*:/);
    }
  });

  it('exposes both next/font variables from the root layout body', () => {
    const layout = readFileSync('app/layout.tsx', 'utf8');
    expect(layout).toMatch(/variable:\s*'--font-inter'/);
    expect(layout).toMatch(/variable:\s*'--font-jetbrains-mono'/);
    const bodyClassName = layout.match(/<body[\s\S]*?className=\{([\s\S]*?)\}\s*>/)?.[1] ?? '';
    expect(bodyClassName.match(/\.variable\b/g)).toHaveLength(2);
  });
});
