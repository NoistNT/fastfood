import { describe, expect, it } from 'vitest';

import {
  DEFAULT_REPORT_PERIOD,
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
});
