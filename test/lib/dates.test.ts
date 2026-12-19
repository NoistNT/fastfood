import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  businessDayFromKey,
  businessDayWindow,
  formatDate,
  formatDateTime,
  formatDayKey,
  formatTime,
  getBusinessTimeZone,
  shiftDateKey,
  toBusinessDateKey,
  toDateKey,
} from '@/lib/dates';

const TIME_ZONE_KEY = 'NEXT_PUBLIC_BUSINESS_TIMEZONE';

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe('getBusinessTimeZone', () => {
  it('defaults to UTC when unconfigured', () => {
    vi.stubEnv(TIME_ZONE_KEY, '');
    expect(getBusinessTimeZone()).toBe('UTC');
  });

  it('accepts a valid IANA zone', () => {
    vi.stubEnv(TIME_ZONE_KEY, 'America/Argentina/Buenos_Aires');
    expect(getBusinessTimeZone()).toBe('America/Argentina/Buenos_Aires');
  });

  it('falls back to UTC on an invalid zone', () => {
    vi.stubEnv(TIME_ZONE_KEY, 'Bogus/Zone');
    expect(getBusinessTimeZone()).toBe('UTC');
  });

  it('revalidates the cached timezone when the env changes', () => {
    vi.stubEnv(TIME_ZONE_KEY, 'America/Argentina/Buenos_Aires');
    expect(getBusinessTimeZone()).toBe('America/Argentina/Buenos_Aires');
    vi.stubEnv(TIME_ZONE_KEY, 'UTC');
    expect(getBusinessTimeZone()).toBe('UTC');
  });

  it('logs once per invalid configured zone', () => {
    vi.stubEnv('NODE_ENV', 'development');
    vi.stubEnv(TIME_ZONE_KEY, 'Bogus/Zone-Cache');
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});

    expect(getBusinessTimeZone()).toBe('UTC');
    expect(getBusinessTimeZone()).toBe('UTC');

    expect(error).toHaveBeenCalledTimes(1);
    expect(error).toHaveBeenCalledWith(
      '[dates] Invalid business timezone configured; falling back to UTC',
      {}
    );
  });
});

describe('businessDayWindow', () => {
  it('buckets a 22:00 ART order to its local day, not the UTC day', () => {
    vi.stubEnv(TIME_ZONE_KEY, 'America/Argentina/Buenos_Aires');
    // 22:00 local (ART = UTC-3) is 01:00 UTC the next day.
    const { start, end } = businessDayWindow('2026-09-11T22:00:00-03:00');
    expect(start.toISOString()).toBe('2026-09-11T03:00:00.000Z');
    expect(end.toISOString()).toBe('2026-09-12T03:00:00.000Z');
  });

  it('stays correct across a spring-forward DST transition', () => {
    vi.stubEnv(TIME_ZONE_KEY, 'America/New_York');
    // 2026-03-08 is 23 hours long in New York.
    const { start, end } = businessDayWindow('2026-03-08T12:00:00-04:00');
    expect(end.getTime() - start.getTime()).toBe(23 * 60 * 60 * 1000);
    expect(start.toISOString()).toBe('2026-03-08T05:00:00.000Z');
  });

  it('stays correct across a fall-back DST transition', () => {
    vi.stubEnv(TIME_ZONE_KEY, 'America/New_York');
    // 2026-11-01 is 25 hours long in New York.
    const { start, end } = businessDayWindow('2026-11-01T12:00:00-05:00');
    expect(end.getTime() - start.getTime()).toBe(25 * 60 * 60 * 1000);
  });

  it('defaults to UTC day boundaries', () => {
    vi.stubEnv(TIME_ZONE_KEY, '');
    const { start, end } = businessDayWindow('2026-09-11T22:00:00Z');
    expect(start.toISOString()).toBe('2026-09-11T00:00:00.000Z');
    expect(end.toISOString()).toBe('2026-09-12T00:00:00.000Z');
  });
});

describe('formatters', () => {
  it('pins display to the business zone regardless of viewer timezone', () => {
    vi.stubEnv(TIME_ZONE_KEY, 'UTC');
    vi.stubEnv('TZ', 'Pacific/Kiritimati'); // UTC+14: bare toLocale* would show Jan 2
    expect(formatDate('2026-01-01T10:00:00Z', { locale: 'en-US' })).toBe('01/01/2026');
  });

  it('formats dates in viewer locale order', () => {
    vi.stubEnv(TIME_ZONE_KEY, 'UTC');
    expect(formatDate('2026-09-05T12:00:00Z', { locale: 'en-US' })).toBe('09/05/2026');
    expect(formatDate('2026-09-05T12:00:00Z', { locale: 'es' })).toBe('05/09/2026');
  });

  it('formats times and datetimes with the business zone', () => {
    vi.stubEnv(TIME_ZONE_KEY, 'America/Argentina/Buenos_Aires');
    expect(formatTime('2026-09-11T22:30:00Z', { locale: 'en-US' })).toBe('07:30 PM');
    expect(formatDateTime('2026-09-11T22:30:00Z', { locale: 'en-US' })).toBe(
      '09/11/2026, 07:30 PM'
    );
  });

  it('uses the updated business zone after an env change', () => {
    vi.stubEnv(TIME_ZONE_KEY, 'America/Argentina/Buenos_Aires');
    expect(formatTime('2026-09-11T22:30:00Z', { locale: 'en-US' })).toBe('07:30 PM');
    vi.stubEnv(TIME_ZONE_KEY, 'UTC');
    expect(formatTime('2026-09-11T22:30:00Z', { locale: 'en-US' })).toBe('10:30 PM');
  });

  it('reuses cached DateTimeFormat instances for identical options', () => {
    const OriginalDateTimeFormat = Intl.DateTimeFormat;
    const spy = vi.spyOn(Intl, 'DateTimeFormat').mockImplementation(function (
      locales?: Intl.LocalesArgument,
      options?: Intl.DateTimeFormatOptions
    ) {
      return new OriginalDateTimeFormat(locales, options);
    });
    const formatOptions = { locale: 'ja-JP', timeZone: 'Asia/Tokyo', weekday: 'long' as const };
    const callsBefore = spy.mock.calls.length;

    const first = formatDate('2026-09-05T12:00:00Z', formatOptions);
    const callsAfterFirst = spy.mock.calls.length;
    const second = formatDate('2026-09-05T12:00:00Z', formatOptions);

    expect(callsAfterFirst).toBe(callsBefore + 1);
    expect(second).toBe(first);
    expect(spy.mock.calls.length).toBe(callsAfterFirst);
  });
});

describe('toBusinessDateKey', () => {
  it('keys by business-local day', () => {
    vi.stubEnv(TIME_ZONE_KEY, 'America/Argentina/Buenos_Aires');
    expect(toBusinessDateKey('2026-09-11T22:00:00-03:00')).toBe('2026-09-11');
    expect(toBusinessDateKey('2026-09-12T02:59:59Z')).toBe('2026-09-11');
  });
});

describe('picker day-key round trip', () => {
  it('preserves the clicked day for a browser east of UTC with business UTC', () => {
    vi.stubEnv(TIME_ZONE_KEY, 'UTC');
    vi.stubEnv('TZ', 'Asia/Tokyo');
    // Tokyo user clicks Sep 12 (local midnight = Sep 11 15:00Z).
    const clicked = new Date('2026-09-12T00:00:00+09:00');
    const key = toDateKey(clicked);
    expect(key).toBe('2026-09-12');

    const window = businessDayFromKey(key);
    expect(window?.start.toISOString()).toBe('2026-09-12T00:00:00.000Z');
    expect(window?.end.toISOString()).toBe('2026-09-13T00:00:00.000Z');
    expect(formatDayKey(key, { locale: 'en-US' })).toBe('09/12/2026');
  });

  it('resolves keys in a western business zone', () => {
    vi.stubEnv(TIME_ZONE_KEY, 'America/Argentina/Buenos_Aires');
    const window = businessDayFromKey('2026-09-12');
    expect(window?.start.toISOString()).toBe('2026-09-12T03:00:00.000Z');
    expect(window?.end.toISOString()).toBe('2026-09-13T03:00:00.000Z');
  });

  it('returns null on malformed keys so callers fall back to instants', () => {
    vi.stubEnv(TIME_ZONE_KEY, 'America/Argentina/Buenos_Aires');
    expect(businessDayFromKey('not-a-date')).toBeNull();
    expect(businessDayFromKey('2026-13-99')).toBeNull();
    expect(businessDayFromKey('2026-02-30')).toBeNull();
    expect(businessDayFromKey('2026-09-12T03:00:00.000Z')).toBeNull();
  });
});

describe('shiftDateKey', () => {
  it('moves across month and year boundaries', () => {
    expect(shiftDateKey('2026-12-31', 1)).toBe('2027-01-01');
    expect(shiftDateKey('2026-03-01', -1)).toBe('2026-02-28');
    expect(shiftDateKey('2024-03-01', -1)).toBe('2024-02-29');
  });

  it('returns null for an invalid key', () => {
    expect(shiftDateKey('2026-02-30', 1)).toBeNull();
    expect(shiftDateKey('nope', 1)).toBeNull();
  });
});
