'use client';

import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { enUS } from 'react-day-picker/locale/en-US';
import { es } from 'react-day-picker/locale/es';
import { History } from 'lucide-react';

import { toDateKey } from '@/lib/dates';
import { Calendar } from '@/modules/core/ui/calendar';

interface OrdersDayPopoverContentProps {
  selectedDay: string;
  todayKey: string;
  isAdmin: boolean;
  onSelectDay: (dayKey: string) => void;
  onClose: () => void;
}

function keyToLocalDate(key: string): Date {
  const [year, month, day] = key.split('-').map(Number);
  return new Date(year, month - 1, day, 12);
}

export function OrdersDayPopoverContent({
  selectedDay,
  todayKey,
  isAdmin,
  onSelectDay,
  onClose,
}: OrdersDayPopoverContentProps) {
  const t = useTranslations('Features.dashboard.orders');
  const locale = useLocale();
  const selectedDate = keyToLocalDate(selectedDay);

  return (
    <>
      <Calendar
        mode="single"
        selected={selectedDate}
        defaultMonth={selectedDate}
        onSelect={(date) => {
          if (date) onSelectDay(toDateKey(date));
        }}
        disabled={(date) => toDateKey(date) > todayKey}
        today={keyToLocalDate(todayKey)}
        locale={locale === 'es' ? es : enUS}
      />
      {isAdmin && (
        <div className="border-t p-2">
          <Link
            href="/dashboard/orders/history"
            onClick={onClose}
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
    </>
  );
}
