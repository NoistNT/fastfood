'use client';

import type { OrderHistoryFilters, OrderHistoryResult } from '@/modules/orders/history';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Loader2, Search, SlidersHorizontal } from 'lucide-react';

import { formatMoney } from '@/lib/money';
import { Button } from '@/modules/core/ui/button';
import { Input } from '@/modules/core/ui/input';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/modules/core/ui/sheet';
import { useIsDesktop } from '@/modules/core/hooks/use-is-desktop';
import { OrderHistoryTable } from '@/modules/dashboard/components/order-history-table';
import {
  ORDER_SOURCE,
  ORDER_STATUS,
  PAYMENT_STATUS,
  type OrderSource,
  type OrderStatus,
  type PaymentStatus,
} from '@/modules/orders/types';

const EMPTY_FILTERS: OrderHistoryFilters = {
  q: '',
  page: 1,
};

const selectClass =
  'h-9 rounded-md border border-input bg-background px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:opacity-50';

const inputLabelClass = 'flex flex-col gap-1 text-xs text-muted-foreground';

interface OrderHistoryViewProps {
  initialResult: OrderHistoryResult;
}

export function OrderHistoryView({ initialResult }: OrderHistoryViewProps) {
  const t = useTranslations('Features.dashboard.orderHistory');
  const tRow = useTranslations('Features.dashboard.table.row');
  const isDesktop = useIsDesktop();
  const [result, setResult] = useState<OrderHistoryResult>(initialResult);
  const [draft, setDraft] = useState<OrderHistoryFilters>(EMPTY_FILTERS);
  const [active, setActive] = useState<OrderHistoryFilters>(EMPTY_FILTERS);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = async (filters: OrderHistoryFilters): Promise<boolean> => {
    setIsLoading(true);
    setError(null);
    try {
      const response = await fetch('/api/orders/history', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify(filters),
      });
      const payload = await response.json();
      if (!response.ok) {
        throw new Error(payload?.error?.message ?? t('loadFailed'));
      }
      setResult(payload.data as OrderHistoryResult);
      setActive(filters);
      setDraft(filters);
      return true;
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : t('loadFailed'));
      return false;
    } finally {
      setIsLoading(false);
    }
  };

  const applyFilters = async () => {
    const ok = await load({ ...draft, page: 1 });
    if (ok) setFiltersOpen(false);
  };

  const clearFilters = async () => {
    setDraft(EMPTY_FILTERS);
    const ok = await load(EMPTY_FILTERS);
    if (ok) setFiltersOpen(false);
  };

  const hasFilters =
    active.q.length > 0 ||
    active.status !== undefined ||
    active.source !== undefined ||
    active.paymentStatus !== undefined ||
    active.driverId !== undefined ||
    active.from !== undefined ||
    active.to !== undefined;

  const activeFilterCount = [
    active.status,
    active.source,
    active.paymentStatus,
    active.driverId,
    active.from,
    active.to,
  ].filter(Boolean).length;

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void applyFilters();
  };

  const patchDraft = (patch: Partial<OrderHistoryFilters>) => {
    setDraft((previous) => ({ ...previous, ...patch }));
  };

  const selectWidth = isDesktop ? '' : ' w-full';

  const errorAlert = error ? (
    <p
      role="alert"
      className="text-sm text-destructive"
    >
      {error}
    </p>
  ) : null;

  const filterSelects = (
    <>
      <select
        value={draft.status ?? ''}
        onChange={(event) =>
          patchDraft({ status: (event.target.value || undefined) as OrderStatus | undefined })
        }
        aria-label={t('statusFilter')}
        className={`${selectClass}${selectWidth}`}
      >
        <option value="">{t('allStatuses')}</option>
        {Object.values(ORDER_STATUS).map((status) => (
          <option
            key={status}
            value={status}
          >
            {tRow(`status.${status}`)}
          </option>
        ))}
      </select>
      <select
        value={draft.source ?? ''}
        onChange={(event) =>
          patchDraft({ source: (event.target.value || undefined) as OrderSource | undefined })
        }
        aria-label={t('sourceFilter')}
        className={`${selectClass}${selectWidth}`}
      >
        <option value="">{t('allSources')}</option>
        {Object.values(ORDER_SOURCE).map((source) => (
          <option
            key={source}
            value={source}
          >
            {tRow(`source.${source}`)}
          </option>
        ))}
      </select>
      <select
        value={draft.paymentStatus ?? ''}
        onChange={(event) =>
          patchDraft({
            paymentStatus: (event.target.value || undefined) as PaymentStatus | undefined,
          })
        }
        aria-label={t('paymentFilter')}
        className={`${selectClass}${selectWidth}`}
      >
        <option value="">{t('allPayments')}</option>
        {Object.values(PAYMENT_STATUS).map((status) => (
          <option
            key={status}
            value={status}
          >
            {tRow(`paymentStatus.${status}`)}
          </option>
        ))}
      </select>
      <select
        value={draft.driverId ?? ''}
        onChange={(event) => patchDraft({ driverId: event.target.value || undefined })}
        aria-label={t('driverFilter')}
        className={`${selectClass}${selectWidth}`}
      >
        <option value="">{t('allDrivers')}</option>
        {result.drivers.map((driver) => (
          <option
            key={driver.id}
            value={driver.id}
          >
            {driver.name}
          </option>
        ))}
      </select>
    </>
  );

  const dateInputs = (
    <>
      <label className={inputLabelClass}>
        <span>{t('from')}</span>
        <Input
          type="date"
          value={draft.from ?? ''}
          onChange={(event) => patchDraft({ from: event.target.value || undefined })}
        />
      </label>
      <label className={inputLabelClass}>
        <span>{t('to')}</span>
        <Input
          type="date"
          value={draft.to ?? ''}
          onChange={(event) => patchDraft({ to: event.target.value || undefined })}
        />
      </label>
    </>
  );

  return (
    <div
      className="space-y-6"
      aria-busy={isLoading}
    >
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{t('title')}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{t('description')}</p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="space-y-3 rounded-xl border bg-card p-3"
      >
        <div className="flex flex-wrap items-center gap-2">
          <div className={isDesktop ? 'relative min-w-56 flex-1' : 'relative min-w-0 flex-1'}>
            <Search
              className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              type="search"
              value={draft.q}
              onChange={(event) => patchDraft({ q: event.target.value })}
              placeholder={t('searchPlaceholder')}
              aria-label={t('searchPlaceholder')}
              className="pl-8"
            />
          </div>
          {isDesktop ? (
            filterSelects
          ) : (
            <Button
              type="button"
              variant="outline"
              onClick={() => setFiltersOpen(true)}
            >
              <SlidersHorizontal
                className="size-4"
                aria-hidden="true"
              />
              {t('filters')}
              {activeFilterCount > 0 && (
                <span className="font-mono text-xs">({activeFilterCount})</span>
              )}
            </Button>
          )}
        </div>

        {isDesktop && (
          <div className="flex flex-wrap items-end gap-2">
            {dateInputs}
            <Button
              type="submit"
              size="sm"
              disabled={isLoading}
            >
              {isLoading && <Loader2 className="size-3.5 animate-spin" />}
              {t('apply')}
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => void clearFilters()}
              disabled={isLoading}
            >
              {t('clear')}
            </Button>
          </div>
        )}
        {!filtersOpen && errorAlert}
      </form>

      {!isDesktop && (
        <Sheet
          open={filtersOpen}
          onOpenChange={setFiltersOpen}
        >
          <SheetContent
            side="bottom"
            className="max-h-[85dvh] space-y-4 overflow-y-auto"
          >
            <SheetHeader className="text-left">
              <SheetTitle>{t('filters')}</SheetTitle>
            </SheetHeader>
            <div className="space-y-3">
              <div className="grid gap-2 sm:grid-cols-2">{filterSelects}</div>
              <div className="grid grid-cols-2 gap-2">{dateInputs}</div>
              {filtersOpen && errorAlert}
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  onClick={() => void applyFilters()}
                  disabled={isLoading}
                >
                  {isLoading && <Loader2 className="size-3.5 animate-spin" />}
                  {t('apply')}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => void clearFilters()}
                  disabled={isLoading}
                >
                  {t('clear')}
                </Button>
              </div>
            </div>
          </SheetContent>
        </Sheet>
      )}

      <section className="rounded-xl border bg-card p-4">
        <div className="mb-3">
          <h2 className="text-sm font-semibold">{t('payoutTitle')}</h2>
          <p className="text-xs text-muted-foreground">{t('payoutDescription')}</p>
        </div>
        {result.driverTotals.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t('payoutEmpty')}</p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {result.driverTotals.map((driver) => (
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
                    {formatMoney(driver.totalEarned)}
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

      <div className={isLoading ? 'opacity-60' : undefined}>
        {result.orders.length === 0 ? (
          <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed bg-card/50 px-6 py-16 text-center">
            <p className="text-sm text-muted-foreground">{t('empty')}</p>
            {hasFilters ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void clearFilters()}
                disabled={isLoading}
              >
                {t('clear')}
              </Button>
            ) : (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void load(active)}
                disabled={isLoading}
              >
                {t('refresh')}
              </Button>
            )}
          </div>
        ) : (
          <OrderHistoryTable orders={result.orders} />
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-muted-foreground">
          {t('pageInfo', {
            page: result.page,
            totalPages: result.totalPages,
            total: result.total,
          })}
        </p>
        {result.totalPages > 1 && (
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={result.page <= 1 || isLoading}
              onClick={() => void load({ ...active, page: result.page - 1 })}
            >
              {t('previous')}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={result.page >= result.totalPages || isLoading}
              onClick={() => void load({ ...active, page: result.page + 1 })}
            >
              {t('next')}
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
