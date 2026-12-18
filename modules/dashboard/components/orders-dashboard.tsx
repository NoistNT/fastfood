'use client';

import type { DeliveryDriverOption } from '@/modules/orders/queries';
import type { OrderDetailsPatch } from '@/modules/orders/components/order-details-dialog';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { History, Plus, Search, X } from 'lucide-react';

import { Button } from '@/modules/core/ui/button';
import { Input } from '@/modules/core/ui/input';
import { OrderCard } from '@/modules/dashboard/components/order-card';
import {
  ORDER_SOURCE,
  ORDER_STATUS,
  type DashboardOrderView,
  type OrderSource,
  type OrderStatus,
} from '@/modules/orders/types';

interface Props {
  orders: DashboardOrderView[];
  drivers: DeliveryDriverOption[];
  isAdmin: boolean;
}

type StatusFilter = 'all' | OrderStatus;
type SourceFilter = 'all' | OrderSource;

export default function OrdersDashboard({ orders, drivers, isAdmin }: Props) {
  const t = useTranslations('Features.dashboard.orders');
  const tStatus = useTranslations('Features.dashboard.table.row.status');
  const tSource = useTranslations('Features.dashboard.table.row.source');
  const [overrides, setOverrides] = useState<Record<string, OrderDetailsPatch>>({});
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [sourceFilter, setSourceFilter] = useState<SourceFilter>('all');

  const handleUpdated = (id: string, patch: OrderDetailsPatch) => {
    setOverrides((previous) => ({
      ...previous,
      [id]: { ...previous[id], ...patch },
    }));
  };

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return orders
      .map((view) => ({
        ...view,
        order: { ...view.order, ...(overrides[view.order.id] ?? {}) },
      }))
      .filter(({ order }) => {
        if (statusFilter !== 'all' && order.status !== statusFilter) return false;
        if (sourceFilter !== 'all' && order.source !== sourceFilter) return false;
        if (!query) return true;
        return (
          order.contactName.toLowerCase().includes(query) ||
          order.contactPhone.toLowerCase().includes(query) ||
          order.id.toLowerCase().includes(query) ||
          order.notes.toLowerCase().includes(query)
        );
      });
  }, [orders, overrides, search, statusFilter, sourceFilter]);

  const hasFilters = search.trim() !== '' || statusFilter !== 'all' || sourceFilter !== 'all';
  const clearFilters = () => {
    setSearch('');
    setStatusFilter('all');
    setSourceFilter('all');
  };

  const selectClass =
    'h-9 rounded-md border border-input bg-background px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50';

  return (
    <div className="flex h-full flex-1 flex-col">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{t('title')}</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {t('subtitle', { count: filtered.length })}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {isAdmin && (
            <Button
              asChild
              variant="outline"
            >
              <Link href="/dashboard/orders/history">
                <History className="mr-1.5 h-4 w-4" />
                {t('historyLink')}
              </Link>
            </Button>
          )}
          <Button asChild>
            <Link href="/dashboard/orders/new">
              <Plus className="mr-1.5 h-4 w-4" />
              {t('newOrder')}
            </Link>
          </Button>
        </div>
      </div>

      <div className="mb-5 flex flex-wrap items-center gap-2 rounded-xl border bg-card p-2">
        <div className="relative min-w-52 flex-1">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={t('searchPlaceholder')}
            aria-label={t('searchPlaceholder')}
            className="pl-8"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(event) => setStatusFilter(event.target.value as StatusFilter)}
          aria-label={t('statusFilter')}
          className={selectClass}
        >
          <option value="all">{t('allStatuses')}</option>
          {Object.values(ORDER_STATUS).map((status) => (
            <option
              key={status}
              value={status}
            >
              {tStatus(status)}
            </option>
          ))}
        </select>
        <select
          value={sourceFilter}
          onChange={(event) => setSourceFilter(event.target.value as SourceFilter)}
          aria-label={t('sourceFilter')}
          className={selectClass}
        >
          <option value="all">{t('allSources')}</option>
          {Object.values(ORDER_SOURCE).map((source) => (
            <option
              key={source}
              value={source}
            >
              {tSource(source)}
            </option>
          ))}
        </select>
        {hasFilters && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={clearFilters}
          >
            <X className="mr-1 h-3.5 w-3.5" />
            {t('clearFilters')}
          </Button>
        )}
      </div>

      {filtered.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-3 rounded-xl border border-dashed bg-card/50 px-6 py-16 text-center">
          <p className="text-sm text-muted-foreground">
            {hasFilters ? t('noMatches') : t('empty')}
          </p>
          {hasFilters ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={clearFilters}
            >
              {t('clearFilters')}
            </Button>
          ) : (
            <Button
              asChild
              size="sm"
            >
              <Link href="/dashboard/orders/new">
                <Plus className="mr-1.5 h-4 w-4" />
                {t('newOrder')}
              </Link>
            </Button>
          )}
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((view) => (
            <OrderCard
              key={view.order.id}
              view={view}
              drivers={drivers}
              onUpdated={handleUpdated}
            />
          ))}
        </div>
      )}
    </div>
  );
}
