import { useTranslations } from 'next-intl';
import { AlertTriangle, Package } from 'lucide-react';

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/modules/core/ui/card';
import { Badge } from '@/modules/core/ui/badge';

interface LowStockAlert {
  id: string;
  ingredientName: string;
  currentStock: number;
  minThreshold: number;
  unit: string;
}

interface LowStockAlertsProps {
  alerts?: LowStockAlert[];
}

export function LowStockAlerts({ alerts = [] }: LowStockAlertsProps) {
  const t = useTranslations('Features.dashboard.inventory');
  if (alerts.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Package
              className="h-5 w-5"
              aria-hidden="true"
            />
            {t('alerts.title')}
          </CardTitle>
          <CardDescription>{t('alerts.description')}</CardDescription>
        </CardHeader>
        <CardContent className="flex items-center gap-2 py-4 text-sm text-muted-foreground">
          <Package
            className="size-4 shrink-0"
            aria-hidden="true"
          />
          <p>{t('alerts.noAlerts')}</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <AlertTriangle className="h-5 w-5 text-destructive" />
          {t('alerts.title')}
          <Badge
            variant="destructive"
            className="ml-auto"
          >
            {alerts.length}
          </Badge>
        </CardTitle>
        <CardDescription>{t('alerts.description')}</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="space-y-3">
          {alerts.map((alert) => (
            <div
              key={alert.id}
              className={
                alert.currentStock === 0
                  ? 'flex flex-col gap-2 rounded-lg border border-destructive/20 bg-destructive/5 p-3 sm:flex-row sm:items-center sm:justify-between sm:p-4'
                  : 'flex flex-col gap-2 rounded-lg border border-warning/30 bg-warning/5 p-3 sm:flex-row sm:items-center sm:justify-between sm:p-4'
              }
            >
              <div className="min-w-0 space-y-1">
                <p className="font-medium">{alert.ingredientName}</p>
                <p className="text-sm text-muted-foreground">
                  {t('alerts.currentStock')}:{' '}
                  <span className="font-mono">
                    {alert.currentStock} {alert.unit}
                  </span>{' '}
                  • {t('alerts.minThreshold')}:{' '}
                  <span className="font-mono">
                    {alert.minThreshold} {alert.unit}
                  </span>
                </p>
              </div>
              <Badge
                variant={alert.currentStock === 0 ? 'destructive' : 'warning'}
                className="w-fit"
              >
                {alert.currentStock === 0 ? t('alerts.outOfStock') : t('alerts.lowStock')}
              </Badge>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
