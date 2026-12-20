'use client';

import type { DashboardSummary } from '@/modules/dashboard/summary-queries';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useLocale, useTranslations } from 'next-intl';
import { Clock, RefreshCw } from 'lucide-react';

import { formatTime } from '@/lib/dates';
import { Button } from '@/modules/core/ui/button';
import { Card, CardContent } from '@/modules/core/ui/card';
import { QueryProvider } from '@/modules/core/components/query-provider';
import { requestJson } from '@/modules/core/lib/api-client';
import { ActiveQueue } from '@/modules/dashboard/components/active-queue';
import { NeedsAttention } from '@/modules/dashboard/components/needs-attention';
import { OverviewCards } from '@/modules/dashboard/components/overview-cards';
import { OverviewCardHeader } from '@/modules/dashboard/components/overview-section';
import { RecentOrders } from '@/modules/dashboard/components/recent-orders';
import { parseDashboardSummary } from '@/modules/dashboard/client-contracts';

const SUMMARY_POLL_INTERVAL_MS = 20_000;

interface OverviewLiveProps {
  initialSummary: DashboardSummary;
  initialUpdatedAt: string;
}

export function OverviewLive({ initialSummary, initialUpdatedAt }: OverviewLiveProps) {
  return (
    <QueryProvider>
      <OverviewLiveContent
        initialSummary={initialSummary}
        initialUpdatedAt={initialUpdatedAt}
      />
    </QueryProvider>
  );
}

function OverviewLiveContent({ initialSummary, initialUpdatedAt }: OverviewLiveProps) {
  const t = useTranslations('Features.dashboard.overview.refresh');
  const tRecent = useTranslations('Features.dashboard.overview.recentOrders');
  const locale = useLocale();
  const [announcement, setAnnouncement] = useState('');
  const summaryQuery = useQuery<DashboardSummary>({
    queryKey: ['dashboard', 'summary'],
    initialData: initialSummary,
    initialDataUpdatedAt: new Date(initialUpdatedAt).getTime(),
    queryFn: ({ signal }) =>
      requestJson<DashboardSummary>('/api/dashboard/summary', {
        signal,
        parse: parseDashboardSummary,
        fallbackErrorMessage: 'Failed to fetch dashboard data',
      }),
    refetchInterval: SUMMARY_POLL_INTERVAL_MS,
    refetchIntervalInBackground: false,
    staleTime: SUMMARY_POLL_INTERVAL_MS / 2,
    refetchOnWindowFocus: false,
    retry: false,
  });
  const summary = summaryQuery.data ?? initialSummary;
  const updatedAtDate = summaryQuery.dataUpdatedAt
    ? new Date(summaryQuery.dataUpdatedAt)
    : new Date(initialUpdatedAt);
  const updatedAt = formatTime(updatedAtDate, { locale });

  const refresh = async () => {
    const result = await summaryQuery.refetch();
    if (!result.isError && result.dataUpdatedAt) {
      setAnnouncement(
        t('updatedAt', {
          time: formatTime(new Date(result.dataUpdatedAt), { locale }),
        })
      );
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground sm:justify-end">
        {summaryQuery.error && (
          <div
            role="alert"
            className="flex basis-full flex-wrap items-center gap-2 text-destructive sm:basis-auto"
          >
            <span>{t('failed')}</span>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => void refresh()}
              disabled={summaryQuery.isFetching}
              aria-busy={summaryQuery.isFetching}
            >
              {t('retry')}
            </Button>
          </div>
        )}
        <span className="inline-flex min-w-0 items-center gap-1.5">
          <Clock
            className="size-3.5 shrink-0"
            aria-hidden="true"
          />
          <time
            dateTime={updatedAtDate.toISOString()}
            className="tabular-nums"
          >
            {t('updatedAt', { time: updatedAt })}
          </time>
        </span>
        <Button
          variant="ghost"
          size="sm"
          className="[&_svg]:size-3.5"
          onClick={() => void refresh()}
          disabled={summaryQuery.isFetching}
          aria-busy={summaryQuery.isFetching}
        >
          <RefreshCw
            className={summaryQuery.isFetching ? 'animate-spin' : undefined}
            aria-hidden="true"
          />
          {t('refresh')}
        </Button>
        <span
          role="status"
          aria-live="polite"
          className="sr-only"
        >
          {announcement}
        </span>
      </div>

      <OverviewCards summary={summary} />

      <div className="grid gap-6 lg:grid-cols-5">
        <div className="order-1 lg:order-none lg:col-span-3 lg:col-start-1 lg:row-start-1">
          <ActiveQueue
            orders={summary.activeQueue}
            total={summary.activeQueueTotal}
          />
        </div>
        <div className="order-2 lg:order-none lg:col-span-2 lg:col-start-4 lg:row-start-1">
          <NeedsAttention attention={summary.needsAttention} />
        </div>
        <div className="order-3 lg:order-none lg:col-span-3 lg:col-start-1 lg:row-start-2">
          <Card>
            <OverviewCardHeader
              title={tRecent('title')}
              description={tRecent('description')}
            />
            <CardContent className="pt-0">
              <RecentOrders orders={summary.recentOrders} />
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
