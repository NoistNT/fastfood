import { describe, expect, it } from 'vitest';

import {
  DEFAULT_REPORT_PERIOD,
  isCanonicalReportPeriodParam,
  parseReportPeriod,
  REPORT_PERIODS,
} from '@/modules/dashboard/reports-period';

describe('report periods', () => {
  it('accepts supported periods and coerces unknown or missing values to the default', () => {
    for (const period of REPORT_PERIODS) {
      expect(parseReportPeriod(period)).toBe(period);
    }
    expect(parseReportPeriod(undefined)).toBe(DEFAULT_REPORT_PERIOD);
    expect(parseReportPeriod(null)).toBe(DEFAULT_REPORT_PERIOD);
    expect(parseReportPeriod('')).toBe(DEFAULT_REPORT_PERIOD);
    expect(parseReportPeriod('bogus')).toBe(DEFAULT_REPORT_PERIOD);
  });

  it('accepts clean URLs and valid non-default periods while canonicalizing the rest', () => {
    expect(isCanonicalReportPeriodParam(undefined)).toBe(true);
    expect(isCanonicalReportPeriodParam('1w')).toBe(true);
    expect(isCanonicalReportPeriodParam('all')).toBe(true);
    expect(isCanonicalReportPeriodParam(DEFAULT_REPORT_PERIOD)).toBe(false);
    expect(isCanonicalReportPeriodParam('bogus')).toBe(false);
    expect(isCanonicalReportPeriodParam('')).toBe(false);
  });
});
