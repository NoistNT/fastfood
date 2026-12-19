import { getTranslations } from 'next-intl/server';

import { InventoryTable } from '@/modules/dashboard/components/inventory-table';
import { InventoryStats } from '@/modules/dashboard/components/inventory-stats';
import { LowStockAlerts } from '@/modules/dashboard/components/low-stock-alerts';
import {
  getInventoryItems,
  getInventoryStats,
  getLowStockAlerts,
} from '@/modules/dashboard/inventory-queries';

export default async function InventoryPage() {
  const t = await getTranslations('Features.dashboard.inventory');
  const [stats, alerts, items] = await Promise.all([
    getInventoryStats(),
    getLowStockAlerts(),
    getInventoryItems(),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{t('title')}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{t('description')}</p>
      </div>

      <InventoryStats stats={stats} />

      <InventoryTable initialItems={items} />

      <LowStockAlerts alerts={alerts} />
    </div>
  );
}
