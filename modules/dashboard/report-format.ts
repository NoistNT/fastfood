import { formatDayKey } from '@/lib/dates';

function dateKeyToUtcDate(key: string): Date {
  const [year, month, day] = key.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day));
}

/** Locale-formatted report date key (short month + day + year). */
export function formatReportDateKey(key: string, locale: string): string {
  return formatDayKey(key, { locale, month: 'short', day: 'numeric', year: 'numeric' });
}

/** Locale-formatted date range with the locale's own range separator. */
export function formatReportDateRange(startKey: string, endKey: string, locale: string): string {
  return new Intl.DateTimeFormat(locale, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  }).formatRange(dateKeyToUtcDate(startKey), dateKeyToUtcDate(endKey));
}

/** Locale-formatted signed percent with one decimal and no sign on zero. */
export function formatSignedPercent(value: number, locale: string): string {
  return new Intl.NumberFormat(locale, {
    style: 'percent',
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
    signDisplay: 'exceptZero',
  }).format(value);
}
