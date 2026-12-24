'use client';

import Link from 'next/link';
import { useEffect } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { enUS } from 'react-day-picker/locale/en-US';
import { es } from 'react-day-picker/locale/es';
import { History } from 'lucide-react';

import { toDateKey } from '@/lib/dates';
import { Calendar } from '@/modules/core/ui/calendar';
import { keyToLocalDate } from '@/modules/dashboard/orders-day-calendar';

interface OrdersDayPopoverContentProps {
  selectedDay: string;
  todayKey: string;
  isAdmin: boolean;
  onSelectDay: (dayKey: string) => void;
  onClose: () => void;
}

function findFirstTabbableControl(container: HTMLElement): HTMLElement | null {
  const candidates = container.querySelectorAll<HTMLElement>(
    'a[href], button, input, select, textarea, [tabindex]'
  );
  for (const candidate of candidates) {
    const isHiddenInput =
      candidate.tagName === 'INPUT' && (candidate as HTMLInputElement).type === 'hidden';
    if (
      candidate.tagName === 'A' ||
      (candidate as HTMLButtonElement).disabled ||
      candidate.hidden ||
      isHiddenInput ||
      candidate.tabIndex < 0
    ) {
      continue;
    }
    return candidate;
  }
  return null;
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

  useEffect(() => {
    const container = document
      .querySelector('[data-slot="calendar"]')
      ?.closest<HTMLElement>('[data-slot="popover-content"]');
    if (!container) return;
    const activeElement = document.activeElement;
    if (activeElement !== container && activeElement !== document.body) return;
    findFirstTabbableControl(container)?.focus({ preventScroll: true });
  }, []);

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
            data-slot="inline-link"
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
