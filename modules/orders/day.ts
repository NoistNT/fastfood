import { getNow } from '@/lib/clock';
import { businessDayFromKey, toBusinessDateKey, type BusinessDayWindow } from '@/lib/dates';

export interface ResolvedOrdersDay {
  selectedDay: string;
  todayKey: string;
  window: BusinessDayWindow;
}

/**
 * Resolves `/dashboard/orders?date=` to a valid non-future business-day key,
 * defaulting to today for missing, malformed, or future dates.
 */
export function resolveOrdersDay(dateParam?: string, now: Date = getNow()): ResolvedOrdersDay {
  const todayKey = toBusinessDateKey(now);
  const requested =
    dateParam && businessDayFromKey(dateParam) && dateParam <= todayKey ? dateParam : todayKey;
  const selectedDay = requested;
  const window = businessDayFromKey(selectedDay);
  if (!window) throw new Error(`Invalid resolved business day: ${selectedDay}`);
  return { selectedDay, todayKey, window };
}
