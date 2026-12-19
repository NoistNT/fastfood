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
        <CardTitle>{t('queue.title')}</CardTitle>
        <CardDescription>{t('queue.description')}</CardDescription>
      </CardHeader>
      <CardContent className="pt-0">
        <div className="grid grid-cols-2 gap-1 md:grid-cols-4">
          {counters.map((counter) => (
            <Link
              key={counter.key}
              href={counter.href}
              className="group flex flex-col gap-1 rounded-lg p-3 transition-colors hover:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              <span className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-muted-foreground">{counter.label}</span>
                <counter.icon
                  className={`size-4 ${counter.iconClass}`}
                  aria-hidden="true"
                />
              </span>
              <span className="flex items-center justify-between gap-2">
                <span className="font-mono text-2xl font-semibold">{counter.value}</span>
                <ChevronRight
                  className="size-4 shrink-0 text-muted-foreground/70 transition-transform group-hover:translate-x-0.5 group-hover:text-foreground"
                  aria-hidden="true"
                />
              </span>
            </Link>
          ))}
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 border-t px-3 pt-3 text-xs text-muted-foreground">
          <Link
            href="/dashboard/orders?status=completed"
            className="rounded-sm hover:text-foreground hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            {t('cards.completed', { count: summary.completedToday })}
          </Link>
          <Link
            href="/dashboard/orders?status=cancelled"
            className="rounded-sm hover:text-foreground hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            {t('cards.cancelled', { count: summary.cancelledToday })}
          </Link>
        </div>
      </CardContent>
    </Card>
  );
}
