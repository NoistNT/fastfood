'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { enUS } from 'react-day-picker/locale/en-US';
import { es } from 'react-day-picker/locale/es';
import { CalendarDays, ChevronLeft, ChevronRight, History } from 'lucide-react';

import { formatDayKey, shiftDateKey, toDateKey } from '@/lib/dates';
import { Button } from '@/modules/core/ui/button';
import { Calendar } from '@/modules/core/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/modules/core/ui/popover';

interface OrdersDayNavProps {
  selectedDay: string;
  todayKey: string;
  isAdmin: boolean;
  filterQuery?: string;
}

function keyToLocalDate(key: string): Date {
  const [year, month, day] = key.split('-').map(Number);
  return new Date(year, month - 1, day, 12);
}

export function OrdersDayNav({
  selectedDay,
  todayKey,
  isAdmin,
  filterQuery = '',
}: OrdersDayNavProps) {
  const t = useTranslations('Features.dashboard.orders');
  const locale = useLocale();
  const router = useRouter();
  const [open, setOpen] = useState(false);

  const selectedDate = keyToLocalDate(selectedDay);
  const selectedLabel = formatDayKey(selectedDay, {
    locale,
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: undefined,
  });
  const previousDay = shiftDateKey(selectedDay, -1);
  const nextDay = shiftDateKey(selectedDay, 1);
  const canGoNext = nextDay !== null && nextDay <= todayKey;

  const goToDay = (dayKey: string | null) => {
    if (!dayKey) return;
    setOpen(false);
    const base = dayKey === todayKey ? '/dashboard/orders' : `/dashboard/orders?date=${dayKey}`;
    const suffix = filterQuery ? `${base.includes('?') ? '&' : '?'}${filterQuery}` : '';
    router.push(`${base}${suffix}`, { scroll: false });
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="inline-flex items-center rounded-md border bg-card p-0.5">
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label={t('previousDay')}
          disabled={!previousDay}
          onClick={() => goToDay(previousDay)}
        >
          <ChevronLeft aria-hidden="true" />
        </Button>
        <Popover
          open={open}
          onOpenChange={setOpen}
        >
          <PopoverTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              aria-label={`${t('selectDay')}: ${selectedLabel}`}
            >
              <CalendarDays aria-hidden="true" />
              <span aria-live="polite">{selectedLabel}</span>
            </Button>
          </PopoverTrigger>
          <PopoverContent
            align="end"
            className="w-auto p-0"
          >
            <Calendar
              mode="single"
              selected={selectedDate}
              defaultMonth={selectedDate}
              onSelect={(date) => {
                if (date) goToDay(toDateKey(date));
              }}
              disabled={(date) => toDateKey(date) > todayKey}
              today={keyToLocalDate(todayKey)}
              locale={locale === 'es' ? es : enUS}
            />
            {isAdmin && (
              <div className="border-t p-2">
                <Link
                  href="/dashboard/orders/history"
                  onClick={() => setOpen(false)}
                  className="flex items-center gap-2 rounded-md px-2 py-1.5 text-sm text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
                >
                  <History
                    className="size-4"
                    aria-hidden="true"
                  />
                  {t('historyLink')}
                </Link>
              </div>
            )}
          </PopoverContent>
        </Popover>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label={t('nextDay')}
          disabled={!canGoNext}
          onClick={() => goToDay(nextDay)}
        >
          <ChevronRight aria-hidden="true" />
        </Button>
      </div>
      {selectedDay !== todayKey && (
        <Button
          type="button"
          variant="outline"
          onClick={() => goToDay(todayKey)}
        >
          {t('today')}
        </Button>
      )}
    </div>
  );
}
