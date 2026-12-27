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

import { Badge } from '@/modules/core/ui/badge';
import { Card, CardContent } from '@/modules/core/ui/card';
import {
  OverviewCardHeader,
  OverviewInfoPopover,
} from '@/modules/dashboard/components/overview-section';
import { ORDER_STATUS_PRESENTATION } from '@/modules/orders/status-presentation';
import { ORDER_STATUS } from '@/modules/orders/types';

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
      iconClass: ORDER_STATUS_PRESENTATION[ORDER_STATUS.PENDING].toneClass,
    },
    {
      key: 'preparing',
      label: t('cards.preparing'),
      value: summary.preparing,
      href: '/dashboard/orders?status=preparing',
      icon: UtensilsCrossed,
      iconClass: ORDER_STATUS_PRESENTATION[ORDER_STATUS.PREPARING].toneClass,
    },
    {
      key: 'ready',
      label: t('cards.ready'),
      value: summary.ready,
      href: '/dashboard/orders?status=ready',
      icon: PackageCheck,
      iconClass: ORDER_STATUS_PRESENTATION[ORDER_STATUS.READY].toneClass,
    },
  ];

  const statusLinks = [
    {
      key: 'completed',
      href: '/dashboard/orders?status=completed',
      label: t('cards.completed'),
      count: summary.completedToday,
      icon: CheckCircle2,
      badgeVariant: ORDER_STATUS_PRESENTATION[ORDER_STATUS.COMPLETED].badgeVariant,
    },
    {
      key: 'cancelled',
      href: '/dashboard/orders?status=cancelled',
      label: t('cards.cancelled'),
      count: summary.cancelledToday,
      icon: XCircle,
      badgeVariant: ORDER_STATUS_PRESENTATION[ORDER_STATUS.CANCELLED].badgeVariant,
    },
  ] as const;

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
          {statusLinks.map((statusLink) => (
            <Badge
              key={statusLink.key}
              variant={statusLink.badgeVariant}
              asChild
              className="flex min-h-9 w-full min-w-0 items-center justify-start gap-0.5 px-1 py-1.5 sm:gap-1 sm:px-2"
            >
              <Link href={statusLink.href}>
                <statusLink.icon
                  className="shrink-0"
                  aria-hidden="true"
                />
                <span className="min-w-0 truncate">{statusLink.label}</span>{' '}
                <span className="ml-auto shrink-0 font-mono text-xs font-semibold tabular-nums sm:text-sm">
                  {statusLink.count}
                </span>
              </Link>
            </Badge>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
