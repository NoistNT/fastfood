'use client';

import type { DashboardAttention } from '@/modules/dashboard/summary-queries';

import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { AlertTriangle, CheckCircle2, ChevronRight, PackageX, Truck } from 'lucide-react';

import { Button } from '@/modules/core/ui/button';
import { Card, CardContent } from '@/modules/core/ui/card';
import {
  OverviewCardHeader,
  OverviewEmptyState,
  OverviewInfoPopover,
  OverviewList,
  OverviewListRow,
} from '@/modules/dashboard/components/overview-section';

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
      iconClass: 'text-destructive',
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
      <OverviewCardHeader
        title={t('title')}
        description={t('description')}
        titleAccessory={
          <OverviewInfoPopover label={t('infoLabel')}>{t('details')}</OverviewInfoPopover>
        }
      />
      <CardContent className="pt-0">
        {rows.length === 0 ? (
          <OverviewEmptyState
            icon={
              <CheckCircle2
                className="size-4 shrink-0 text-success"
                aria-hidden="true"
              />
            }
            message={t('allClear')}
            action={
              <Button
                variant="outline"
                size="sm"
                asChild
              >
                <Link href="/dashboard/orders">{t('openBoard')}</Link>
              </Button>
            }
          />
        ) : (
          <OverviewList>
            {rows.map((row) => (
              <OverviewListRow
                key={row.key}
                href={row.href}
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
              </OverviewListRow>
            ))}
          </OverviewList>
        )}
      </CardContent>
    </Card>
  );
}
