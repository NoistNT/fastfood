import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  centsToMoney,
  formatMoney,
  InvalidMoneyError,
  isValidDeliveryFee,
  isValidMoney,
  isValidPositiveMoney,
  lineSubtotal,
  moneyToCents,
  normalizeMoney,
  orderTotal,
  sumMoney,
} from '@/lib/money';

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

  it('formats with the requested viewer locale and fraction digits', () => {
    expect(formatMoney('1234.5', { locale: 'es-AR' })).toBe('US$\u00a01.234,50');
    expect(formatMoney(1234.5, { locale: 'es-AR', fractionDigits: 0 })).toBe('US$\u00a01.235');
  });

  it('falls back to en-US on an invalid locale and keeps the configured currency', () => {
    expect(formatMoney('10', { locale: 'invalid_locale' })).toBe('$10.00');
    vi.stubEnv('NEXT_PUBLIC_CURRENCY', 'EUR');
    expect(formatMoney('10', { locale: 'invalid_locale' })).toBe('€10.00');
  });

  it('uses the configured fork currency', () => {
    vi.stubEnv('NEXT_PUBLIC_CURRENCY', 'EUR');
    expect(formatMoney('10')).toBe('€10.00');
  });

  it('falls back to USD on an invalid currency', () => {
    vi.stubEnv('NEXT_PUBLIC_CURRENCY', 'NOTACURRENCY');
    expect(formatMoney('10')).toBe('$10.00');
  });

  it('keeps the viewer locale and falls back to USD when currency and locale are invalid', () => {
    vi.stubEnv('NEXT_PUBLIC_CURRENCY', 'NOTACURRENCY');
    expect(formatMoney('10', { locale: 'es-AR' })).toBe('US$\u00a010,00');
    expect(formatMoney('10', { locale: 'invalid_locale' })).toBe('$10.00');
  });

  it('reuses cached formatters and keys them by locale, env, and fraction digits', () => {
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

    expect(formatMoney('10', { locale: 'es-AR' })).toBe('GBP\u00a010,00');
    expect(spy.mock.calls.length).toBe(callsAfterFirst + 1);
    expect(formatMoney('20', { locale: 'es-AR' })).toBe('GBP\u00a020,00');
    expect(spy.mock.calls.length).toBe(callsAfterFirst + 1);

    expect(formatMoney('10', { fractionDigits: 0 })).toBe('£10');
    expect(spy.mock.calls.length).toBe(callsAfterFirst + 2);

    vi.stubEnv('NEXT_PUBLIC_CURRENCY', 'AUD');
    expect(formatMoney('10')).toBe('A$10.00');
    expect(spy.mock.calls.length).toBe(callsAfterFirst + 3);
  });
});

describe('money arithmetic', () => {
  it('parses and validates numeric(10,2) strings to integer cents', () => {
    expect(isValidMoney(' 10.50 ')).toBe(true);
    expect(isValidPositiveMoney('0.01')).toBe(true);
    expect(isValidPositiveMoney('0.00')).toBe(false);
    expect(moneyToCents('10.5')).toBe(1050);
    expect(moneyToCents('1.234')).toBeNull();
    expect(moneyToCents('12abc')).toBeNull();
  });

  it('normalizes valid amounts to two decimals', () => {
    expect(normalizeMoney('10.5')).toBe('10.50');
    expect(normalizeMoney('0')).toBe('0.00');
    expect(normalizeMoney(' 8.99 ')).toBe('8.99');
    expect(centsToMoney(1050)).toBe('10.50');
  });

  it('computes line subtotals and sums in integer cents without float drift', () => {
    expect(lineSubtotal('8.99', 3)).toBe('26.97');
    expect(lineSubtotal('0.10', 3)).toBe('0.30');
    expect(lineSubtotal('10.5', 0)).toBe('0.00');
    expect(sumMoney(['0.10', '0.20', null, undefined])).toBe('0.30');
    expect(sumMoney([])).toBe('0.00');
  });

  it('computes order totals from subtotal and optional delivery fee', () => {
    expect(orderTotal('25.50', '3.50')).toBe('29.00');
    expect(orderTotal('10.99', '0.01')).toBe('11.00');
    expect(orderTotal('10.99', null)).toBe('10.99');
  });

  it('allows display aggregates beyond the numeric(10,2) column bound but rejects overflowing order totals', () => {
    expect(centsToMoney(10_000_000_000)).toBe('100000000.00');
    expect(lineSubtotal('99999999.99', 2)).toBe('199999999.98');
    expect(sumMoney(['199999999.98', '0.02'])).toBe('200000000.00');
    expect(() => orderTotal('99999999.99', '0.01')).toThrow(InvalidMoneyError);
  });

  it('rejects invalid amounts and quantities instead of coercing floats', () => {
    expect(() => normalizeMoney('1.234')).toThrow(InvalidMoneyError);
    expect(() => lineSubtotal('12abc', 1)).toThrow(InvalidMoneyError);
    expect(() => lineSubtotal('1.00', 1.5)).toThrow(RangeError);
    expect(() => lineSubtotal('1.00', -1)).toThrow(RangeError);
    expect(() => sumMoney(['10.00', 'not-money'])).toThrow(InvalidMoneyError);
    expect(() => orderTotal('10.00', '-1.00')).toThrow(InvalidMoneyError);
    expect(() => centsToMoney(-100)).toThrow(InvalidMoneyError);
  });

  it('keeps delivery-fee validation aligned with money rules', () => {
    expect(isValidDeliveryFee('3.50')).toBe(true);
    expect(isValidDeliveryFee('3.555')).toBe(false);
    expect(isValidDeliveryFee('999999999.99')).toBe(false);
  });
});
