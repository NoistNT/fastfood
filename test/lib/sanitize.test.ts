import { describe, expect, it } from 'vitest';

import { sanitizeEmail, sanitizeInput, sanitizeText } from '@/lib/sanitize';

describe('lib/sanitize', () => {
  it('normalizes email addresses and removes whitespace', () => {
    expect(sanitizeEmail('  John.Doe@Example.COM \n')).toBe('john.doe@example.com');
  });

  it('collapses whitespace and strips control characters in text', () => {
    expect(sanitizeText('  hello\u0000\t  world\u007f  ')).toBe('hello world');
  });

  it('dispatches sanitizeInput by type and tolerates empty input', () => {
    expect(sanitizeInput('  A@B.COM ', 'email')).toBe('a@b.com');
    expect(sanitizeInput(' hello  world ', 'text')).toBe('hello world');
    expect(sanitizeInput('', 'text')).toBe('');
  });
});
