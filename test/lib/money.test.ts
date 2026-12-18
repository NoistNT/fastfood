import { afterEach, describe, expect, it, vi } from 'vitest';

import { formatMoney } from '@/lib/money';

describe('formatMoney', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('formats currency with two decimals by default', () => {
    expect(formatMoney('1234.5')).toBe('$1,234.50');
    expect(formatMoney(0)).toBe('$0.00');
  });

  it('supports whole-unit formatting for chart axes', () => {
    expect(formatMoney(1234.5, { fractionDigits: 0 })).toBe('$1,235');
  });

  it('uses the configured fork currency', () => {
    vi.stubEnv('NEXT_PUBLIC_CURRENCY', 'ARS');
    expect(formatMoney('10')).toContain('10.00');
  });
});
