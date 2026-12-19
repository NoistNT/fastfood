'use client';

import type { DriverEarningsTotal } from '@/modules/orders/history';

import { useLocale, useTranslations } from 'next-intl';

import { formatMoney } from '@/lib/money';

interface OrderHistoryPayoutsProps {
  driverTotals: DriverEarningsTotal[];
}

export function OrderHistoryPayouts({ driverTotals }: OrderHistoryPayoutsProps) {
  const t = useTranslations('Features.dashboard.orderHistory');
  const locale = useLocale();

  return (
    <section className="rounded-xl border bg-card p-4">
      <div className="mb-3">
        <h2 className="text-sm font-semibold">{t('payoutTitle')}</h2>
        <p className="text-xs text-muted-foreground">{t('payoutDescription')}</p>
      </div>
      {driverTotals.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t('payoutEmpty')}</p>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {driverTotals.map((driver) => (
            <div
              key={driver.driverId}
              className="rounded-lg border bg-muted/20 p-3"
            >
              <p className="text-sm font-medium">{driver.driverName}</p>
              <div className="mt-2 flex items-end justify-between gap-3">
                <p className="text-xs text-muted-foreground">
                  {t('payoutCompleted')}:{' '}
                  <span className="font-mono font-medium text-foreground">
                    {driver.completedCount}
                  </span>
                </p>
                <p className="font-mono text-sm font-semibold">
                  {formatMoney(driver.totalEarned, { locale })}
                </p>
              </div>
              <p className="mt-0.5 text-right text-xs uppercase tracking-wide text-muted-foreground">
                {t('payoutEarned')}
              </p>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
