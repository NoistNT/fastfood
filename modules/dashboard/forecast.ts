import { businessDayFromKey, shiftDateKey, toBusinessDateKey } from '@/lib/dates';

export type ForecastTrend = 'up' | 'down' | 'stable' | null;

export interface ForecastWindow {
  previousStart: string;
  previousEnd: string;
  currentStart: string;
  currentEnd: string;
  nextStart: string;
  nextEnd: string;
}

export interface RevenueForecastData {
  currentRevenue: number;
  previousRevenue: number;
  growthRate: number | null;
  projectedRevenue: number | null;
  trend: ForecastTrend;
}

const TREND_THRESHOLD = 0.05; // ±5% counts as a real movement; smaller is stable

/** Fixed forecast window: 30 calendar days compared with the prior 30. */
export const FORECAST_WINDOW_DAYS = 30;

const roundMoney = (value: number) => Math.round(value * 100) / 100;

function requireDateKey(key: string | null): string {
  if (key === null) throw new Error('Invalid forecast window date key');
  return key;
}

/**
 * Business-day date keys for three adjacent 30-day calendar windows anchored
 * at `now`: prior 30 days ending yesterday, current 30 days through today,
 * and the next 30 days starting tomorrow. Every range spans 30 inclusive
 * calendar dates with no overlap.
 */
export function buildForecastWindow(now: Date): ForecastWindow {
  const today = toBusinessDateKey(now);
  const currentStart = requireDateKey(shiftDateKey(today, -(FORECAST_WINDOW_DAYS - 1)));
  return {
    previousStart: requireDateKey(shiftDateKey(today, -(2 * FORECAST_WINDOW_DAYS - 1))),
    previousEnd: requireDateKey(shiftDateKey(currentStart, -1)),
    currentStart,
    currentEnd: today,
    nextStart: requireDateKey(shiftDateKey(today, 1)),
    nextEnd: requireDateKey(shiftDateKey(today, FORECAST_WINDOW_DAYS)),
  };
}

/** UTC instants bounding the prior/current fixed business-day windows. */
export function forecastWindowInstants(now: Date): {
  previousStart: Date;
  currentStart: Date;
  currentEndExclusive: Date;
} {
  const window = buildForecastWindow(now);
  const previous = businessDayFromKey(window.previousStart);
  const current = businessDayFromKey(window.currentStart);
  const next = businessDayFromKey(window.nextStart);
  if (!previous || !current || !next) throw new Error('Invalid forecast window date key');
  return {
    previousStart: previous.start,
    currentStart: current.start,
    currentEndExclusive: next.start,
  };
}

/**
 * Projects the next 30 days from real revenue: compares the last 30 days with
 * the previous 30 and carries that growth rate forward one period. With no
 * prior revenue there is no baseline — growth and projection are null instead
 * of inventing an assumption.
 */
export function buildRevenueForecast(
  currentRevenue: number,
  previousRevenue: number
): RevenueForecastData {
  const current = roundMoney(Math.max(0, currentRevenue));
  const previous = roundMoney(Math.max(0, previousRevenue));

  if (previous === 0) {
    return {
      currentRevenue: current,
      previousRevenue: previous,
      growthRate: null,
      projectedRevenue: null,
      trend: null,
    };
  }

  const growthRate = (current - previous) / previous;
  const trend: ForecastTrend =
    growthRate >= TREND_THRESHOLD ? 'up' : growthRate <= -TREND_THRESHOLD ? 'down' : 'stable';

  return {
    currentRevenue: current,
    previousRevenue: previous,
    growthRate,
    projectedRevenue: roundMoney(current * (1 + growthRate)),
    trend,
  };
}
