'use client';

import type { DashboardAttention } from '@/modules/dashboard/summary-queries';

import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { AlertTriangle, CheckCircle2, ChevronRight, PackageX, Truck } from 'lucide-react';

import { Button } from '@/modules/core/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/modules/core/ui/card';

interface NeedsAttentionProps {
  attention: DashboardAttention;
}

export function NeedsAttention({ attention }: NeedsAttentionProps) {
  const t = useTranslations('Features.dashboard.overview.needsAttention');

  const rows = [
    {
      key: 'missingFee',
      count: attention.missingFee,
      href: '/dashboard/orders?attention=missing_fee',
      title: t('missingFee'),
      hint: t('missingFeeHint'),
      icon: AlertTriangle,
      iconClass: 'text-warning',
    },
    {
      key: 'unassignedDriver',
      count: attention.unassignedDriver,
      href: '/dashboard/orders?attention=unassigned_driver',
      title: t('unassignedDriver'),
      hint: t('unassignedDriverHint'),
      icon: Truck,
      iconClass: 'text-info',
    },
    {
      key: 'lowStock',
      count: attention.lowStock,
      href: '/dashboard/inventory',
      title: t('lowStock'),
      hint: t('lowStockHint'),
      icon: PackageX,
      iconClass: 'text-destructive',
    },
  ].filter((row) => row.count > 0);

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="space-y-1.5 border-b pb-3">
          <CardTitle>{t('title')}</CardTitle>
          <CardDescription>{t('description')}</CardDescription>
        </div>
      </CardHeader>
      <CardContent className="pt-0">
        {rows.length === 0 ? (
          <div className="flex flex-col items-start gap-3 py-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <CheckCircle2
                className="size-4 shrink-0 text-success"
                aria-hidden="true"
              />
              <p>{t('allClear')}</p>
            </div>
            <Button
              variant="outline"
              size="sm"
              asChild
            >
              <Link href="/dashboard/orders">{t('openBoard')}</Link>
            </Button>
          </div>
        ) : (
          <ul className="divide-y rounded-lg border">
            {rows.map((row) => (
              <li
                key={row.key}
                className="first:rounded-t-lg last:rounded-b-lg transition-colors hover:bg-accent"
              >
                <Link
                  href={row.href}
                  className="flex items-center justify-between gap-3 px-3 py-2.5"
                >
                  <span className="flex min-w-0 items-start gap-2.5">
                    <row.icon
                      className={`mt-0.5 size-4 shrink-0 ${row.iconClass}`}
                      aria-hidden="true"
                    />
                    <span className="min-w-0">
                      <span className="block text-sm font-medium">
                        {row.title} · <span className="font-mono">{row.count}</span>
                      </span>
                      <span className="block text-xs text-muted-foreground">{row.hint}</span>
                    </span>
                  </span>
                  <ChevronRight
                    className="size-4 shrink-0 text-muted-foreground"
                    aria-hidden="true"
                  />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
