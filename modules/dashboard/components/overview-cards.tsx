'use client';

import type { DashboardSummary } from '@/modules/dashboard/summary-queries';

import Link from 'next/link';
import { useTranslations } from 'next-intl';
import {
  CheckCircle2,
  ChevronRight,
  ClipboardList,
  Clock,
  PackageCheck,
  UtensilsCrossed,
  XCircle,
} from 'lucide-react';

import { Card, CardContent } from '@/modules/core/ui/card';
import {
  OverviewCardHeader,
  OverviewInfoPopover,
} from '@/modules/dashboard/components/overview-section';

interface OverviewCardsProps {
  summary: DashboardSummary;
}

export function OverviewCards({ summary }: OverviewCardsProps) {
  const t = useTranslations('Features.dashboard.overview');

  const counters = [
    {
      key: 'ordersToday',
      label: t('cards.ordersToday'),
      value: summary.ordersToday,
      href: '/dashboard/orders',
      icon: ClipboardList,
      iconClass: 'text-muted-foreground',
    },
    {
      key: 'pending',
      label: t('cards.pending'),
      value: summary.pending,
      href: '/dashboard/orders?status=pending',
      icon: Clock,
      iconClass: 'text-warning',
    },
    {
      key: 'preparing',
      label: t('cards.preparing'),
      value: summary.preparing,
      href: '/dashboard/orders?status=preparing',
      icon: UtensilsCrossed,
      iconClass: 'text-info',
    },
    {
      key: 'ready',
      label: t('cards.ready'),
      value: summary.ready,
      href: '/dashboard/orders?status=ready',
      icon: PackageCheck,
      iconClass: 'text-success',
    },
  ];

  return (
    <Card>
      <OverviewCardHeader
        title={t('queue.title')}
        description={t('queue.description')}
        titleAccessory={
          <OverviewInfoPopover label={t('queue.infoLabel')}>
            {t('queue.details')}
          </OverviewInfoPopover>
        }
      />
      <CardContent className="pt-0">
        <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
          {counters.map((counter) => (
            <Link
              key={counter.key}
              href={counter.href}
              className="group grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 gap-y-1 rounded-lg border bg-card p-3 transition-colors hover:bg-accent hover:text-accent-foreground md:grid-cols-[minmax(0,1fr)_auto_auto] md:px-2 lg:grid-cols-[minmax(0,1fr)_auto] lg:px-3"
            >
              <span className="col-start-1 row-start-1 text-xs font-medium text-muted-foreground md:col-span-3 lg:col-span-1">
                {counter.label}
              </span>
              <counter.icon
                className={`col-start-2 row-start-1 size-4 shrink-0 justify-self-end md:col-start-2 md:row-start-2 lg:col-start-2 lg:row-start-1 ${counter.iconClass}`}
                aria-hidden="true"
              />
              <span className="col-start-1 row-start-2 font-mono text-2xl font-semibold">
                {counter.value}
              </span>
              <ChevronRight
                className="col-start-2 row-start-2 size-4 shrink-0 justify-self-end text-muted-foreground/70 transition-transform group-hover:translate-x-0.5 group-hover:text-foreground md:col-start-3 lg:col-start-2"
                aria-hidden="true"
              />
            </Link>
          ))}
        </div>
        <div className="mt-3 grid grid-cols-2 gap-1.5 border-t pt-3 sm:gap-2">
          <Link
            href="/dashboard/orders?status=completed"
            className="flex min-h-9 min-w-0 items-center gap-0.5 rounded-md border border-success/40 bg-success/10 px-1 py-1.5 text-xs font-medium text-success transition-colors hover:bg-success/20 sm:gap-1 sm:px-2 dark:border-success/30 dark:bg-success/[8%] [@media(pointer:coarse)]:min-h-11"
          >
            <CheckCircle2
              className="size-3 shrink-0 sm:size-3.5"
              aria-hidden="true"
            />
            <span className="min-w-0 truncate">{t('cards.completed')}</span>{' '}
            <span className="ml-auto shrink-0 font-mono text-xs font-semibold tabular-nums sm:text-sm">
              {summary.completedToday}
            </span>
          </Link>
          <Link
            href="/dashboard/orders?status=cancelled"
            className="flex min-h-9 min-w-0 items-center gap-0.5 rounded-md border border-destructive/40 bg-destructive/10 px-1 py-1.5 text-xs font-medium text-destructive transition-colors hover:bg-destructive/20 sm:gap-1 sm:px-2 dark:border-destructive/30 dark:bg-destructive/[8%] [@media(pointer:coarse)]:min-h-11"
          >
            <XCircle
              className="size-3 shrink-0 sm:size-3.5"
              aria-hidden="true"
            />
            <span className="min-w-0 truncate">{t('cards.cancelled')}</span>{' '}
            <span className="ml-auto shrink-0 font-mono text-xs font-semibold tabular-nums sm:text-sm">
              {summary.cancelledToday}
            </span>
          </Link>
        </div>
      </CardContent>
    </Card>
  );
}
