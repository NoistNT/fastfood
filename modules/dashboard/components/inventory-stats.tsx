import { getLocale, getTranslations } from 'next-intl/server';
import { Package, AlertTriangle, PackageX, DollarSign } from 'lucide-react';

import { Card, CardContent, CardHeader, CardTitle } from '@/modules/core/ui/card';
import { Badge } from '@/modules/core/ui/badge';
import { formatMoney } from '@/lib/money';

interface InventoryStatsData {
  totalItems: number;
  lowStockItems: number;
  totalValue: number;
  outOfStockItems: number;
}

interface InventoryStatsProps {
  stats?: InventoryStatsData;
}

export async function InventoryStats({ stats }: InventoryStatsProps) {
  const [locale, t] = await Promise.all([
    getLocale(),
    getTranslations('Features.dashboard.inventory'),
  ]);
  const finalStats: InventoryStatsData = stats ?? {
    totalItems: 0,
    lowStockItems: 0,
    totalValue: 0,
    outOfStockItems: 0,
  };
  const statItems = [
    {
      title: t('stats.totalItems'),
      value: finalStats.totalItems.toString(),
      icon: Package,
      description: t('stats.totalItemsDesc'),
    },
    {
      title: t('stats.lowStock'),
      value: finalStats.lowStockItems.toString(),
      icon: AlertTriangle,
      description: t('stats.lowStockDesc'),
      variant: 'warning' as const,
    },
    {
      title: t('stats.outOfStock'),
      value: finalStats.outOfStockItems.toString(),
      icon: PackageX,
      description: t('stats.outOfStockDesc'),
      variant: 'destructive' as const,
    },
    {
      title: t('stats.totalValue'),
      value: formatMoney(finalStats.totalValue, { locale }),
      icon: DollarSign,
      description: t('stats.totalValueDesc'),
    },
  ];

  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {statItems.map((stat, index) => (
        <Card key={index}>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">{stat.title}</CardTitle>
            <stat.icon
              className="h-4 w-4 text-muted-foreground"
              aria-hidden="true"
            />
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-2xl font-bold">{stat.value}</span>
              {stat.variant === 'warning' && finalStats.lowStockItems > 0 && (
                <Badge variant="warning">{t('stats.lowStockBadge')}</Badge>
              )}
              {stat.variant === 'destructive' && finalStats.outOfStockItems > 0 && (
                <Badge variant="destructive">{t('stats.outOfStockBadge')}</Badge>
              )}
            </div>
            <p className="text-xs text-muted-foreground">{stat.description}</p>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
