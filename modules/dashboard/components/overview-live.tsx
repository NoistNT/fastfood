'use client';

import type { DashboardSummary } from '@/modules/dashboard/summary-queries';

import { useState } from 'react';
import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query';
import { useLocale, useTranslations } from 'next-intl';
import { RefreshCw } from 'lucide-react';

import { formatTime } from '@/lib/dates';
import { Button } from '@/modules/core/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/modules/core/ui/card';
import { requestJson } from '@/modules/core/lib/api-client';
import { ActiveQueue } from '@/modules/dashboard/components/active-queue';
import { NeedsAttention } from '@/modules/dashboard/components/needs-attention';
import { OverviewCards } from '@/modules/dashboard/components/overview-cards';
import { RecentOrders } from '@/modules/dashboard/components/recent-orders';
import { parseDashboardSummary } from '@/modules/dashboard/client-contracts';

const SUMMARY_POLL_INTERVAL_MS = 20_000;

interface OverviewLiveProps {
  initialSummary: DashboardSummary;
  initialUpdatedAt: string;
}

export function OverviewLive({ initialSummary, initialUpdatedAt }: OverviewLiveProps) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            retry: false,
            refetchOnWindowFocus: false,
          },
        },
      })
  );

  return (
    <QueryClientProvider client={queryClient}>
      <OverviewLiveContent
        initialSummary={initialSummary}
        initialUpdatedAt={initialUpdatedAt}
      />
    </QueryClientProvider>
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
    retry: false,
  });
  const summary = summaryQuery.data ?? initialSummary;
  const updatedAt = summaryQuery.dataUpdatedAt
    ? formatTime(new Date(summaryQuery.dataUpdatedAt), { locale })
    : formatTime(new Date(initialUpdatedAt), { locale });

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
      <div className="flex flex-wrap items-center justify-end gap-2 text-xs text-muted-foreground">
        {summaryQuery.error && (
          <div
            role="alert"
            className="flex items-center gap-2 text-destructive"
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
        <span>{t('updatedAt', { time: updatedAt })}</span>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => void refresh()}
          disabled={summaryQuery.isFetching}
          aria-busy={summaryQuery.isFetching}
        >
          <RefreshCw
            className={`size-3.5 ${summaryQuery.isFetching ? 'animate-spin' : ''}`}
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
            <CardHeader>
              <CardTitle>{tRecent('title')}</CardTitle>
              <CardDescription>{tRecent('description')}</CardDescription>
            </CardHeader>
            <CardContent>
              <RecentOrders orders={summary.recentOrders} />
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
