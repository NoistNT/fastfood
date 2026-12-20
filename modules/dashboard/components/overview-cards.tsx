'use client';

import type { DashboardSummary } from '@/modules/dashboard/summary-queries';

import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { ChevronRight, ClipboardList, Clock, PackageCheck, UtensilsCrossed } from 'lucide-react';

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/modules/core/ui/card';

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
      <CardHeader className="pb-3">
        <div className="space-y-1.5 border-b pb-3">
          <CardTitle>{t('queue.title')}</CardTitle>
          <CardDescription>{t('queue.description')}</CardDescription>
        </div>
      </CardHeader>
      <CardContent className="pt-0">
        <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
          {counters.map((counter) => (
            <Link
              key={counter.key}
              href={counter.href}
              className="group grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 gap-y-1 rounded-lg border border-input bg-background p-3 shadow-xs transition-colors hover:bg-accent hover:text-accent-foreground md:grid-cols-[minmax(0,1fr)_auto_auto] md:px-2 lg:grid-cols-[minmax(0,1fr)_auto] lg:px-3"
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
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 border-t px-3 pt-3 text-xs text-muted-foreground">
          <Link
            href="/dashboard/orders?status=completed"
            className="rounded-sm hover:text-foreground hover:underline"
          >
            {t('cards.completed', { count: summary.completedToday })}
          </Link>
          <Link
            href="/dashboard/orders?status=cancelled"
            className="rounded-sm hover:text-foreground hover:underline"
          >
            {t('cards.cancelled', { count: summary.cancelledToday })}
          </Link>
        </div>
      </CardContent>
    </Card>
  );
}
