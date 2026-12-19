import { toBusinessDateKey } from '@/lib/dates';

export type ForecastTrend = 'up' | 'down' | 'stable' | null;

export interface ForecastWindow {
  previousStart: string;
  currentStart: string;
  currentEnd: string;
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

const DAY_MS = 24 * 60 * 60 * 1000;
/** Fixed forecast window: 30 current days compared with the prior 30. */
export const FORECAST_WINDOW_MS = 30 * DAY_MS;

const roundMoney = (value: number) => Math.round(value * 100) / 100;

/** Business-day date keys for the fixed forecast windows, anchored at `now`. */
export function buildForecastWindow(now: Date): ForecastWindow {
  return {
    previousStart: toBusinessDateKey(new Date(now.getTime() - 2 * FORECAST_WINDOW_MS)),
    currentStart: toBusinessDateKey(new Date(now.getTime() - FORECAST_WINDOW_MS)),
    currentEnd: toBusinessDateKey(now),
    nextEnd: toBusinessDateKey(new Date(now.getTime() + FORECAST_WINDOW_MS)),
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
