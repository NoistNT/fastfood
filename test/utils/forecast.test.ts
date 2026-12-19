import { describe, expect, it } from 'vitest';

import {
  buildForecastWindow,
  buildRevenueForecast,
  forecastWindowInstants,
} from '@/modules/dashboard/forecast';

describe('buildRevenueForecast', () => {
  it('grows the projection using the real period-over-period rate', () => {
    expect(buildRevenueForecast(110, 100)).toEqual({
      currentRevenue: 110,
      previousRevenue: 100,
      growthRate: 0.1,
      projectedRevenue: 121,
      trend: 'up',
    });
  });

  it('projects a decline when the current period fell', () => {
    expect(buildRevenueForecast(95, 100)).toEqual({
      currentRevenue: 95,
      previousRevenue: 100,
      growthRate: -0.05,
      projectedRevenue: 90.25,
      trend: 'down',
    });
  });

  it('treats small movements as stable', () => {
    const forecast = buildRevenueForecast(102, 100);
    expect(forecast.growthRate).toBeCloseTo(0.02);
    expect(forecast.projectedRevenue).toBe(104.04);
    expect(forecast.trend).toBe('stable');
  });

  it('returns no projection when there is no prior period to compare', () => {
    expect(buildRevenueForecast(250, 0)).toEqual({
      currentRevenue: 250,
      previousRevenue: 0,
      growthRate: null,
      projectedRevenue: null,
      trend: null,
    });
  });

  it('rounds money to two decimals and clamps negative inputs', () => {
    expect(buildRevenueForecast(33.33, 30)).toMatchObject({
      currentRevenue: 33.33,
      previousRevenue: 30,
      projectedRevenue: 37.03,
    });
    expect(buildRevenueForecast(-5, 0)).toMatchObject({
      currentRevenue: 0,
      previousRevenue: 0,
      growthRate: null,
    });
  });
});

describe('buildForecastWindow', () => {
  it('reports the fixed rolling 30-day windows as business date keys', () => {
    expect(buildForecastWindow(new Date('2026-01-15T15:00:00.000Z'))).toEqual({
      previousStart: '2025-11-17',
      previousEnd: '2025-12-16',
      currentStart: '2025-12-17',
      currentEnd: '2026-01-15',
      nextStart: '2026-01-16',
      nextEnd: '2026-02-14',
    });
  });

  it('derives adjacent 30-day business-day window instants', () => {
    expect(forecastWindowInstants(new Date('2026-01-15T15:00:00.000Z'))).toEqual({
      previousStart: new Date('2025-11-17T00:00:00.000Z'),
      currentStart: new Date('2025-12-17T00:00:00.000Z'),
      currentEndExclusive: new Date('2026-01-16T00:00:00.000Z'),
    });
  });
});
