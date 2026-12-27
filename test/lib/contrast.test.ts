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

function resolveVariable(vars: Record<string, string>, value: string): string {
  let current = value;
  for (let depth = 0; depth < 8; depth += 1) {
    const match = current.match(/^var\(--([a-z0-9-]+)\)$/i);
    if (!match) return current;
    const next = vars[match[1]];
    if (!next) throw new Error(`Missing token --${match[1]}`);
    current = next;
  }
  throw new Error(`Unresolved token reference ${value}`);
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

function relativeLuminance(rgb: Rgb): number {
  const [r, g, b] = rgb.map((channel) => {
    const value = channel / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: Rgb, b: Rgb): number {
  const l1 = relativeLuminance(a);
  const l2 = relativeLuminance(b);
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
  return hslToRgb(resolveVariable(vars, value));
}

describe('semantic color contrast', () => {
  it.each(['pending', 'info', 'success', 'completed', 'destructive'])(
    'keeps light %s status tones legible on paper and rail',
    (token) => {
      const color = rgb(lightVars, token);
      expect(contrast(color, rgb(lightVars, 'background'))).toBeGreaterThanOrEqual(4.5);
      expect(contrast(color, rgb(lightVars, 'card'))).toBeGreaterThanOrEqual(4.5);
    }
  );

  it.each(['pending', 'info', 'success', 'completed', 'destructive'])(
    'keeps dark %s status tones legible on paper and rail',
    (token) => {
      const color = rgb(darkVars, token);
      expect(contrast(color, rgb(darkVars, 'background'))).toBeGreaterThanOrEqual(4.5);
      expect(contrast(color, rgb(darkVars, 'card'))).toBeGreaterThanOrEqual(4.5);
    }
  );

  it('keeps ink status labels legible on tinted status chips in both modes', () => {
    for (const vars of [lightVars, darkVars]) {
      const ink = rgb(vars, 'foreground');
      for (const token of ['pending', 'info', 'primary', 'success', 'completed', 'destructive']) {
        const color = rgb(vars, token);
        for (const surface of [rgb(vars, 'card'), rgb(vars, 'background')]) {
          expect(contrast(ink, blend(color, surface, 0.1))).toBeGreaterThanOrEqual(4.5);
          expect(contrast(ink, blend(color, surface, 0.15))).toBeGreaterThanOrEqual(4.5);
        }
      }
    }
  });

  it('keeps completed and cancelled chip labels legible on plain and tinted surfaces', () => {
    for (const [mode, vars] of [
      ['light', lightVars],
      ['dark', darkVars],
    ] as const) {
      const card = rgb(vars, 'card');
      const background = rgb(vars, 'background');

      const completed = rgb(vars, 'completed');
      for (const surface of [card, background]) {
        expect(contrast(completed, surface)).toBeGreaterThanOrEqual(4.5);
        expect(contrast(completed, blend(completed, surface, 0.1))).toBeGreaterThanOrEqual(4.5);
      }

      const destructive = rgb(vars, 'destructive');
      const destructiveAlphas = mode === 'dark' ? [0.05, 0.1, 0.15] : [0.05, 0.1];
      for (const surface of [card, background]) {
        expect(contrast(destructive, surface)).toBeGreaterThanOrEqual(4.5);
        for (const alpha of destructiveAlphas) {
          expect(contrast(destructive, blend(destructive, surface, alpha))).toBeGreaterThanOrEqual(
            4.5
          );
        }
      }
    }
  });

  it('keeps ember/link money ink legible on paper and rail in both modes', () => {
    for (const vars of [lightVars, darkVars]) {
      const link = rgb(vars, 'link');
      expect(contrast(link, rgb(vars, 'card'))).toBeGreaterThanOrEqual(4.5);
      expect(contrast(link, rgb(vars, 'background'))).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('keeps the demo banner tag and description legible on the info wash in both modes', () => {
    const lightInfo = rgb(lightVars, 'info');
    expect(contrast(lightInfo, rgb(lightVars, 'card'))).toBeGreaterThanOrEqual(4.5);
    expect(
      contrast(
        rgb(lightVars, 'muted-foreground'),
        blend(lightInfo, rgb(lightVars, 'background'), 0.1)
      )
    ).toBeGreaterThanOrEqual(4.5);

    const darkInfo = rgb(darkVars, 'info');
    expect(contrast(darkInfo, rgb(darkVars, 'card'))).toBeGreaterThanOrEqual(4.5);
    expect(
      contrast(
        rgb(darkVars, 'muted-foreground'),
        blend(darkInfo, rgb(darkVars, 'background'), 0.15)
      )
    ).toBeGreaterThanOrEqual(4.5);
  });

  it('keeps light ink, muted ink, and stone text at AA on paper and rail', () => {
    for (const token of ['foreground', 'muted-foreground', 'ink3', 'stone']) {
      const text = rgb(lightVars, token);
      expect(contrast(text, rgb(lightVars, 'card'))).toBeGreaterThanOrEqual(4.5);
      expect(contrast(text, rgb(lightVars, 'background'))).toBeGreaterThanOrEqual(4.5);
    }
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

  it('keeps dark ink ramp and stone text at AA on paper and rail', () => {
    for (const token of ['foreground', 'muted-foreground', 'ink3', 'stone']) {
      const text = rgb(darkVars, token);
      expect(contrast(text, rgb(darkVars, 'card'))).toBeGreaterThanOrEqual(4.5);
      expect(contrast(text, rgb(darkVars, 'background'))).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('keeps the dark ember CTA legible with white text and the dark link readable on rail', () => {
    const white: Rgb = [255, 255, 255];
    expect(contrast(rgb(darkVars, 'primary'), white)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(rgb(darkVars, 'link'), rgb(darkVars, 'background'))).toBeGreaterThanOrEqual(
      4.5
    );
    expect(contrast(rgb(darkVars, 'link'), rgb(darkVars, 'card'))).toBeGreaterThanOrEqual(4.5);
  });

  it('syncs canonical palette values across globals.css, DESIGN.md, and design.json', () => {
    const design = JSON.parse(readFileSync('.impeccable/design.json', 'utf8')) as {
      extensions: { colorMeta: Record<string, { canonical: string }> };
    };
    const designMd = readFileSync('DESIGN.md', 'utf8');
    const palette: [key: string, token: string, mode: 'light' | 'dark'][] = [
      ['paper', 'paper', 'light'],
      ['rail', 'rail', 'light'],
      ['ink', 'ink', 'light'],
      ['ink2', 'ink2', 'light'],
      ['ink3', 'ink3', 'light'],
      ['line', 'line', 'light'],
      ['line2', 'line2', 'light'],
      ['ember', 'ember', 'light'],
      ['link', 'link', 'light'],
      ['amber', 'amber', 'light'],
      ['info', 'info', 'light'],
      ['danger', 'red', 'light'],
      ['success', 'green', 'light'],
      ['completed', 'completed', 'light'],
      ['stone', 'stone', 'light'],
      ['warm-gray', 'warm-gray', 'light'],
      ['dark-paper', 'paper', 'dark'],
      ['dark-rail', 'rail', 'dark'],
      ['dark-ink', 'ink', 'dark'],
      ['dark-ink2', 'ink2', 'dark'],
      ['dark-ink3', 'ink3', 'dark'],
      ['dark-line', 'line', 'dark'],
      ['dark-line2', 'line2', 'dark'],
      ['dark-ember', 'ember', 'dark'],
      ['dark-link', 'link', 'dark'],
      ['dark-amber', 'amber', 'dark'],
      ['dark-info', 'info', 'dark'],
      ['dark-danger', 'red', 'dark'],
      ['dark-success', 'green', 'dark'],
      ['dark-completed', 'completed', 'dark'],
      ['dark-stone', 'stone', 'dark'],
      ['dark-warm-gray', 'warm-gray', 'dark'],
    ];

    for (const [paletteKey, token, mode] of palette) {
      const vars = mode === 'light' ? lightVars : darkVars;
      const canonical = `hsl(${resolveVariable(vars, vars[token] ?? '')})`;
      expect(design.extensions.colorMeta[paletteKey]?.canonical).toBe(canonical);
      expect(designMd).toContain(canonical);
    }
  });
});
