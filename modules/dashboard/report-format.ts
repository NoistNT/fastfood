import { formatDayKey } from '@/lib/dates';

/** Locale-formatted report date key (short month + day + year). */
export function formatReportDateKey(key: string, locale: string): string {
  return formatDayKey(key, { locale, month: 'short', day: 'numeric', year: 'numeric' });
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
