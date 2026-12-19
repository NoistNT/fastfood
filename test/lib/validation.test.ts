import { describe, expect, it } from 'vitest';

import {
  isValidMoney,
  isValidPositiveMoney,
  moneyToCents,
  tryParseJsonBody,
  parseJsonBody,
  parsePositiveIntId,
} from '@/lib/validation';

describe('shared validation helpers', () => {
  it('bounds money strings to numeric(10,2)', () => {
    expect(isValidMoney('0')).toBe(true);
    expect(isValidMoney('99999999.99')).toBe(true);
    expect(isValidMoney(' 10.50 ')).toBe(true);
    expect(isValidMoney('100000000.00')).toBe(false);
    expect(isValidMoney('1.234')).toBe(false);
    expect(isValidMoney('12abc')).toBe(false);
    expect(isValidMoney('-1.00')).toBe(false);
    expect(isValidMoney('Infinity')).toBe(false);
  });

  it('requires positive values for catalog prices and parses cents', () => {
    expect(isValidPositiveMoney('0.01')).toBe(true);
    expect(isValidPositiveMoney('0.00')).toBe(false);
    expect(isValidPositiveMoney('0')).toBe(false);
    expect(moneyToCents('99,999')).toBeNull();
    expect(moneyToCents('99999999.99')).toBe(9_999_999_999);
    expect(moneyToCents('0.1')).toBe(10);
    expect(moneyToCents('10.5')).toBe(1050);
  });

  it('parses only strict positive int4 path ids', () => {
    expect(parsePositiveIntId('1')).toBe(1);
    expect(parsePositiveIntId('2147483647')).toBe(2_147_483_647);
    expect(parsePositiveIntId('0')).toBeNull();
    expect(parsePositiveIntId('1abc')).toBeNull();
    expect(parsePositiveIntId('1.5')).toBeNull();
    expect(parsePositiveIntId('01')).toBeNull();
    expect(parsePositiveIntId('2147483648')).toBeNull();
  });

  it('returns null for malformed JSON bodies', async () => {
    const ok = new Request('http://test.com', { method: 'POST', body: JSON.stringify({ a: 1 }) });
    await expect(parseJsonBody(ok)).resolves.toEqual({ a: 1 });
    const bad = new Request('http://test.com', { method: 'POST', body: 'not-json' });
    await expect(parseJsonBody(bad)).resolves.toBeNull();
  });

  it('distinguishes malformed JSON from an explicit null payload', async () => {
    const bad = new Request('http://test.com', { method: 'POST', body: 'not-json' });
    await expect(tryParseJsonBody(bad)).resolves.toEqual({ ok: false });
    const nullBody = new Request('http://test.com', { method: 'POST', body: 'null' });
    await expect(tryParseJsonBody(nullBody)).resolves.toEqual({ ok: true, body: null });
  });
});
