import { afterEach, describe, expect, it, vi } from 'vitest';

import { formatMoney } from '@/lib/money';

describe('formatMoney', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it('formats currency with two decimals by default', () => {
    expect(formatMoney('1234.5')).toBe('$1,234.50');
    expect(formatMoney(0)).toBe('$0.00');
  });

  it('supports whole-unit formatting for chart axes', () => {
    expect(formatMoney(1234.5, { fractionDigits: 0 })).toBe('$1,235');
  });

  it('uses the configured fork currency', () => {
    vi.stubEnv('NEXT_PUBLIC_CURRENCY', 'EUR');
    expect(formatMoney('10')).toBe('€10.00');
  });

  it('falls back to USD on an invalid currency', () => {
    vi.stubEnv('NEXT_PUBLIC_CURRENCY', 'NOTACURRENCY');
    expect(formatMoney('10')).toBe('$10.00');
  });

  it('reuses cached formatters and keys them by env and fraction digits', () => {
    const OriginalNumberFormat = Intl.NumberFormat;
    const spy = vi.spyOn(Intl, 'NumberFormat').mockImplementation(function (
      locales?: Intl.LocalesArgument,
      options?: Intl.NumberFormatOptions
    ) {
      return new OriginalNumberFormat(locales, options);
    });
    vi.stubEnv('NEXT_PUBLIC_CURRENCY', 'GBP');
    const callsBefore = spy.mock.calls.length;

    expect(formatMoney('10')).toBe('£10.00');
    const callsAfterFirst = spy.mock.calls.length;
    expect(formatMoney('20')).toBe('£20.00');
    expect(spy.mock.calls.length).toBe(callsAfterFirst);
    expect(callsAfterFirst).toBe(callsBefore + 1);

    expect(formatMoney('10', { fractionDigits: 0 })).toBe('£10');
    expect(spy.mock.calls.length).toBe(callsAfterFirst + 1);

    vi.stubEnv('NEXT_PUBLIC_CURRENCY', 'AUD');
    expect(formatMoney('10')).toBe('A$10.00');
    expect(spy.mock.calls.length).toBe(callsAfterFirst + 2);
  });
});
