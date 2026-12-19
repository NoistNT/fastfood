// Geometry mirror for the day-picker popover: p-3 root (24px) + h-(--cell-size)
// caption (32px) + gap-4 (16px) + text-xs weekday row (16px) + each week's
// mt-2 (8px) + square cell (32px). The admin history footer adds border-t (1px)
// + p-2 (16px) + py-1.5 link (12px) + text-sm line (20px) = 49px.
const CELL_SIZE_PX = 32;
const CALENDAR_WIDTH_PX = 7 * CELL_SIZE_PX + 24;
const CALENDAR_CHROME_HEIGHT_PX = 24 + 32 + 16 + 16;
const CALENDAR_WEEK_HEIGHT_PX = 8 + CELL_SIZE_PX;
const HISTORY_LINK_HEIGHT_PX = 49;

export interface OrdersDayPopoverGeometry {
  width: number;
  height: number;
}

export function keyToLocalDate(key: string): Date {
  const [year, month, day] = key.split('-').map(Number);
  return new Date(year, month - 1, day, 12);
}

export function getCalendarWeekCount(selectedDay: string, locale: string): number {
  const selectedDate = keyToLocalDate(selectedDay);
  const year = selectedDate.getFullYear();
  const month = selectedDate.getMonth();
  const firstWeekday = new Date(year, month, 1).getDay();
  // Matches the Calendar locale pair in OrdersDayPopoverContent (enUS vs es).
  const weekStartsOn = locale === 'es' ? 1 : 0;
  const leadingDays = (firstWeekday - weekStartsOn + 7) % 7;
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  return Math.ceil((leadingDays + daysInMonth) / 7);
}

export function getOrdersDayPopoverGeometry(
  selectedDay: string,
  locale: string,
  isAdmin: boolean
): OrdersDayPopoverGeometry {
  const weeks = getCalendarWeekCount(selectedDay, locale);
  return {
    width: CALENDAR_WIDTH_PX,
    height:
      CALENDAR_CHROME_HEIGHT_PX +
      weeks * CALENDAR_WEEK_HEIGHT_PX +
      (isAdmin ? HISTORY_LINK_HEIGHT_PX : 0),
  };
}
