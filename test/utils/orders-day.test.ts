import { afterEach, describe, expect, it, vi } from 'vitest';

import { resolveOrdersDay } from '@/modules/orders/day';

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('resolveOrdersDay', () => {
  it('defaults to the business-local today when no date is provided', () => {
    vi.stubEnv('NEXT_PUBLIC_BUSINESS_TIMEZONE', 'America/Argentina/Buenos_Aires');
    const now = new Date('2026-09-12T02:30:00Z'); // Sep 11 23:30 in ART
    expect(resolveOrdersDay(undefined, now)).toMatchObject({
      selectedDay: '2026-09-11',
      todayKey: '2026-09-11',
    });
  });

  it('keeps a valid selected day and falls back to today for invalid input', () => {
    const now = new Date('2026-09-12T12:00:00Z');
    expect(resolveOrdersDay('2026-09-10', now)).toMatchObject({
      selectedDay: '2026-09-10',
      todayKey: '2026-09-12',
    });
    expect(resolveOrdersDay('2026-02-30', now)).toMatchObject({
      selectedDay: '2026-09-12',
      todayKey: '2026-09-12',
    });
    expect(resolveOrdersDay('not-a-date', now).selectedDay).toBe('2026-09-12');
    expect(resolveOrdersDay('2026-09-13', now).selectedDay).toBe('2026-09-12');
  });
});
