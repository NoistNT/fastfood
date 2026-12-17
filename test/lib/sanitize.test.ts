import { describe, expect, it } from 'vitest';

import {
  sanitizeEmail,
  sanitizeFilename,
  sanitizeInput,
  sanitizePhone,
  sanitizeSqlInput,
  sanitizeText,
  sanitizeUrl,
} from '@/lib/sanitize';

describe('lib/sanitize', () => {
  it('normalizes email addresses and removes whitespace', () => {
    expect(sanitizeEmail('  John.Doe@Example.COM \n')).toBe('john.doe@example.com');
  });

  it('collapses whitespace and strips control characters in text', () => {
    expect(sanitizeText('  hello\u0000\t  world\u007f  ')).toBe('hello world');
  });

  it('keeps only digits and plus signs in phone numbers up to 20 chars', () => {
    expect(sanitizePhone('+54 (9) 11 1234-5678')).toBe('+5491112345678');
    expect(sanitizePhone('1'.repeat(30))).toHaveLength(20);
  });

  it('accepts http(s) URLs and rejects other schemes or malformed input', () => {
    expect(sanitizeUrl('https://example.com/path?q=1')).toBe('https://example.com/path?q=1');
    expect(sanitizeUrl('javascript:alert(1)')).toBe('');
    expect(sanitizeUrl('not a url')).toBe('');
  });

  it('strips path-unsafe characters and leading/trailing dots from filenames', () => {
    expect(sanitizeFilename('..bad<>name?.txt')).toBe('badname.txt');
    expect(sanitizeFilename('a'.repeat(300))).toHaveLength(255);
  });

  it('escapes single quotes and removes semicolons/comments in SQL-like input', () => {
    const result = sanitizeSqlInput("O'Brien; -- drop");
    expect(result).toContain("O''Brien");
    expect(result).not.toContain(';');
    expect(result).not.toContain('--');
  });

  it('dispatches sanitizeInput by type and tolerates empty input', () => {
    expect(sanitizeInput('  A@B.COM ', 'email')).toBe('a@b.com');
    expect(sanitizeInput(' hello  world ', 'text')).toBe('hello world');
    expect(sanitizeInput('', 'text')).toBe('');
  });
});
