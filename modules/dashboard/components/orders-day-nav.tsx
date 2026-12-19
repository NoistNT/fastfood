'use client';

import dynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';
import { createContext, useContext, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react';

import { formatDayKey, shiftDateKey } from '@/lib/dates';
import { Button } from '@/modules/core/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/modules/core/ui/popover';
import {
  getOrdersDayPopoverGeometry,
  type OrdersDayPopoverGeometry,
} from '@/modules/dashboard/orders-day-calendar';

const loadOrdersDayPopoverContent = () =>
  import('@/modules/dashboard/components/orders-day-popover-content').then(
    (mod) => mod.OrdersDayPopoverContent
  );

const preloadOrdersDayPopoverContent = () => {
  void loadOrdersDayPopoverContent().catch(() => undefined);
};

const OrdersDayPopoverGeometryContext = createContext<OrdersDayPopoverGeometry | null>(null);

function OrdersDayPopoverFallback() {
  const geometry = useContext(OrdersDayPopoverGeometryContext);
  const { width, height } = geometry ?? { width: 248, height: 288 };
  return (
    <div
      aria-hidden="true"
      style={{ width, height }}
    />
  );
}

const OrdersDayPopoverContent = dynamic(loadOrdersDayPopoverContent, {
  ssr: false,
  loading: () => <OrdersDayPopoverFallback />,
});

interface OrdersDayNavProps {
  selectedDay: string;
  todayKey: string;
  isAdmin: boolean;
  filterQuery?: string;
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
              onPointerEnter={preloadOrdersDayPopoverContent}
              onFocus={preloadOrdersDayPopoverContent}
            >
              <CalendarDays aria-hidden="true" />
              <span aria-live="polite">{selectedLabel}</span>
            </Button>
          </PopoverTrigger>
          <PopoverContent
            align="end"
            className="w-auto p-0"
          >
            {open && (
              <OrdersDayPopoverGeometryContext.Provider
                value={getOrdersDayPopoverGeometry(selectedDay, locale, isAdmin)}
              >
                <OrdersDayPopoverContent
                  selectedDay={selectedDay}
                  todayKey={todayKey}
                  isAdmin={isAdmin}
                  onSelectDay={goToDay}
                  onClose={() => setOpen(false)}
                />
              </OrdersDayPopoverGeometryContext.Provider>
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
