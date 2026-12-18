import { businessDayFromKey, toBusinessDateKey } from '@/lib/dates';

export interface ResolvedOrdersDay {
  selectedDay: string;
  todayKey: string;
}

/** Resolves `/dashboard/orders?date=` to a valid business-day key, defaulting to today. */
export function resolveOrdersDay(dateParam?: string, now: Date = new Date()): ResolvedOrdersDay {
  const todayKey = toBusinessDateKey(now);
  const selectedDay = dateParam && businessDayFromKey(dateParam) ? dateParam : todayKey;
  return { selectedDay, todayKey };
}
