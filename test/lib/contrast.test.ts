import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

type Rgb = [number, number, number];

function extractBlock(css: string, selector: string): string {
  const startIndex = css.indexOf(`${selector} {`);
  if (startIndex < 0) throw new Error(`Missing ${selector} block`);
  const open = css.indexOf('{', startIndex);
  let depth = 0;
  for (let index = open; index < css.length; index += 1) {
    if (css[index] === '{') depth += 1;
    if (css[index] === '}') {
      depth -= 1;
      if (depth === 0) return css.slice(open + 1, index);
    }
  }
  throw new Error(`Unclosed ${selector} block`);
}

function parseVariables(block: string): Record<string, string> {
  const vars: Record<string, string> = {};
  for (const match of block.matchAll(/--([a-z0-9-]+):\s*([^;]+);/gi)) {
    vars[match[1]] = match[2].trim();
  }
  return vars;
}

function hslToRgb(hsl: string): Rgb {
  const [h, sPercent, lPercent] = hsl.split(/\s+/).map((part) => parseFloat(part));
  const s = sPercent / 100;
  const l = lPercent / 100;
  const k = (n: number) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return [f(0) * 255, f(8) * 255, f(4) * 255];
}

function lightenRgb(rgb: Rgb): number {
  const [r, g, b] = rgb.map((channel) => {
    const value = channel / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: Rgb, b: Rgb): number {
  const l1 = lightenRgb(a);
  const l2 = lightenRgb(b);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

function blend(foreground: Rgb, background: Rgb, alpha: number): Rgb {
  return foreground.map(
    (channel, index) => channel * alpha + background[index] * (1 - alpha)
  ) as Rgb;
}

const css = readFileSync('app/globals.css', 'utf8');
const lightVars = parseVariables(extractBlock(css, ':root'));
const darkVars = parseVariables(extractBlock(css, '.dark'));

function rgb(vars: Record<string, string>, name: string): Rgb {
  const value = vars[name];
  if (!value) throw new Error(`Missing token --${name}`);
  return hslToRgb(value);
}

describe('semantic color contrast', () => {
  it.each(['primary', 'destructive', 'success', 'warning', 'info'])(
    'keeps light %s chips, soft fills, and text at AA on the warm background',
    (token) => {
      const text = rgb(lightVars, token);
      const background = rgb(lightVars, 'background');
      const card = rgb(lightVars, 'card');

      expect(contrast(text, background)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(text, blend(text, background, 0.1))).toBeGreaterThanOrEqual(4.5);
      expect(contrast(text, blend(text, background, 0.05))).toBeGreaterThanOrEqual(4.5);
      expect(contrast(text, blend(text, card, 0.1))).toBeGreaterThanOrEqual(4.5);
    }
  );

  it('keeps the light demo banner warning text at AA on its tinted strip', () => {
    const warning = rgb(lightVars, 'warning');
    const background = rgb(lightVars, 'background');
    expect(contrast(warning, blend(warning, background, 0.1))).toBeGreaterThanOrEqual(4.5);
  });

  it('keeps dark destructive readable on cards, popovers, muted rows, and soft fills', () => {
    const destructive = rgb(darkVars, 'destructive');
    const card = rgb(darkVars, 'card');
    const popover = rgb(darkVars, 'popover');
    const muted = rgb(darkVars, 'muted');
    const secondary = rgb(darkVars, 'secondary');
    const rowHover = blend(muted, card, 0.5);

    for (const surface of [card, popover, muted, secondary, rowHover]) {
      expect(contrast(destructive, surface)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(destructive, blend(destructive, surface, 0.08))).toBeGreaterThanOrEqual(4.5);
      expect(contrast(destructive, blend(destructive, surface, 0.1))).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('keeps dark semantic chips at AA on cards and background', () => {
    for (const token of ['primary', 'destructive', 'success', 'warning', 'info']) {
      const text = rgb(darkVars, token);
      expect(contrast(text, rgb(darkVars, 'background'))).toBeGreaterThanOrEqual(4.5);
      expect(contrast(text, blend(text, rgb(darkVars, 'card'), 0.08))).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('syncs canonical palette values across globals.css, DESIGN.md, and design.json', () => {
    const design = JSON.parse(readFileSync('.impeccable/design.json', 'utf8')) as {
      extensions: { colorMeta: Record<string, { canonical: string }> };
    };
    const designMd = readFileSync('DESIGN.md', 'utf8');
    const mapping: [key: string, token: string, mode: 'light' | 'dark'][] = [
      ['ember-orange-red', 'primary', 'light'],
      ['ember-orange-red-lifted', 'primary', 'dark'],
      ['signal-red', 'destructive', 'light'],
      ['kitchen-green', 'success', 'light'],
      ['ticket-amber', 'warning', 'light'],
      ['courier-blue', 'info', 'light'],
      ['dark-signal-red', 'destructive', 'dark'],
      ['dark-kitchen-green', 'success', 'dark'],
      ['dark-ticket-amber', 'warning', 'dark'],
      ['dark-courier-blue', 'info', 'dark'],
    ];

    for (const [paletteKey, token, mode] of mapping) {
      const vars = mode === 'light' ? lightVars : darkVars;
      const canonical = `hsl(${vars[token]})`;
      expect(design.extensions.colorMeta[paletteKey]?.canonical).toBe(canonical);
      expect(designMd).toContain(canonical);
    }
  });
});
