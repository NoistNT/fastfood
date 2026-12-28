import { describe, expect, it } from 'vitest';

import { formatPhoneNumber, normalizePhoneNumber } from '@/lib/phone';

describe('normalizePhoneNumber', () => {
  it('strips formatting from local numbers', () => {
    expect(normalizePhoneNumber('(011) 4444-5555')).toBe('01144445555');
  });

  it('collapses international variants to the same key', () => {
    expect(normalizePhoneNumber('+54 9 11 2345-6789')).toBe(normalizePhoneNumber('549112345 6789'));
  });

  it('returns empty string for nullish input', () => {
    expect(normalizePhoneNumber(null)).toBe('');
    expect(normalizePhoneNumber(undefined)).toBe('');
    expect(normalizePhoneNumber('')).toBe('');
  });

  it('keeps already-normalized values untouched', () => {
    expect(normalizePhoneNumber('5491123456789')).toBe('5491123456789');
  });

  it('formats Argentine mobile numbers and falls back to neutral grouping', () => {
    expect(formatPhoneNumber('5493834271234')).toBe('+54 9 383 427-1234');
    expect(formatPhoneNumber('5491123456789')).toBe('+54 9 11 2345-6789');
    expect(formatPhoneNumber('1234')).toBe('1234');
    expect(formatPhoneNumber(null)).toBe('');
  });
});
