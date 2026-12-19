import { formatDayKey } from '@/lib/dates';

export const REPORT_PERIODS = ['1w', '2w', '30d', '6m', '1y', 'all'] as const;

export type ReportPeriod = (typeof REPORT_PERIODS)[number];

export const DEFAULT_REPORT_PERIOD: ReportPeriod = '30d';

// Forecast stays fixed to the trailing two 30-day periods per GLOSSARY.md,
// independent of the chart period selector.
export const FORECAST_REPORT_PERIOD: ReportPeriod = '30d';

export function parseReportPeriod(value?: string | null): ReportPeriod {
  return value && (REPORT_PERIODS as readonly string[]).includes(value)
    ? (value as ReportPeriod)
    : DEFAULT_REPORT_PERIOD;
}

/**
 * Canonical report URLs omit the default period and carry only valid period
 * keys. Anything else (including `?period=bogus` or `?period=30d`) redirects
 * to the clean `/dashboard/reports` URL so the address bar matches the data.
 */
export function isCanonicalReportPeriodParam(value: string | undefined | null): boolean {
  if (value === undefined) return true;
  return value !== DEFAULT_REPORT_PERIOD && parseReportPeriod(value) === value;
}

/** Locale-formatted report date key (short month + day + year). */
export function formatReportDateKey(key: string, locale: string): string {
  return formatDayKey(key, { locale, month: 'short', day: 'numeric', year: 'numeric' });
}
