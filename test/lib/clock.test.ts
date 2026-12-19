import { afterEach, describe, expect, it } from 'vitest';

import { getNow } from '@/lib/clock';

const originalFixedNow = process.env.VISUAL_FIXED_NOW;

afterEach(() => {
  if (originalFixedNow === undefined) {
    delete process.env.VISUAL_FIXED_NOW;
  } else {
    process.env.VISUAL_FIXED_NOW = originalFixedNow;
  }
});

describe('getNow', () => {
  it('returns the fixed visual clock when VISUAL_FIXED_NOW is set', () => {
    process.env.VISUAL_FIXED_NOW = '2026-01-15T15:00:00.000Z';
    expect(getNow().toISOString()).toBe('2026-01-15T15:00:00.000Z');
  });

  it('falls back to the real clock for missing or invalid values', () => {
    delete process.env.VISUAL_FIXED_NOW;
    expect(Math.abs(getNow().getTime() - Date.now())).toBeLessThan(1000);

    process.env.VISUAL_FIXED_NOW = 'not-a-date';
    expect(Math.abs(getNow().getTime() - Date.now())).toBeLessThan(1000);
  });
});
