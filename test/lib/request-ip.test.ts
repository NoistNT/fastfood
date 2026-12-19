import { describe, expect, it } from 'vitest';

import { getClientIp } from '@/lib/request-ip';

function requestWith(headers: Record<string, string | null>) {
  const lookup = new Map(Object.entries(headers).map(([key, value]) => [key.toLowerCase(), value]));
  return {
    headers: {
      get: (name: string) => lookup.get(name.toLowerCase()) ?? null,
    },
  };
}

describe('getClientIp', () => {
  it('prefers x-real-ip over forwarded headers', () => {
    const ip = getClientIp(
      requestWith({
        'x-real-ip': '203.0.113.5',
        'x-forwarded-for': '198.51.100.7, 10.0.0.1',
        'x-vercel-forwarded-for': '192.0.2.9',
      })
    );

    expect(ip).toBe('203.0.113.5');
  });

  it('falls back to the first x-forwarded-for entry, then x-vercel-forwarded-for', () => {
    expect(
      getClientIp(
        requestWith({
          'x-forwarded-for': ' 198.51.100.7 , 10.0.0.1 ',
          'x-vercel-forwarded-for': '192.0.2.9',
        })
      )
    ).toBe('198.51.100.7');

    expect(getClientIp(requestWith({ 'x-vercel-forwarded-for': ' 192.0.2.9, 10.0.0.2' }))).toBe(
      '192.0.2.9'
    );
  });

  it('skips blank or whitespace-only header values', () => {
    expect(
      getClientIp(
        requestWith({
          'x-real-ip': '   ',
          'x-forwarded-for': ' , 198.51.100.7',
          'x-vercel-forwarded-for': '192.0.2.9',
        })
      )
    ).toBe('198.51.100.7');

    expect(
      getClientIp(
        requestWith({
          'x-real-ip': ' , ',
          'x-forwarded-for': '   ',
          'x-vercel-forwarded-for': ' , 192.0.2.9',
        })
      )
    ).toBe('192.0.2.9');
  });

  it('falls back to loopback when no usable header is present', () => {
    expect(getClientIp(requestWith({}))).toBe('127.0.0.1');
    expect(
      getClientIp(
        requestWith({
          'x-real-ip': null,
          'x-forwarded-for': ' , ',
          'x-vercel-forwarded-for': '',
        })
      )
    ).toBe('127.0.0.1');
  });
});
