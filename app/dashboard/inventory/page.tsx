import { getTranslations } from 'next-intl/server';

import { errorMessage, logError } from '@/lib/log-error';
import { InventoryTable } from '@/modules/dashboard/components/inventory-table';
import { InventoryStats } from '@/modules/dashboard/components/inventory-stats';
import { LowStockAlerts } from '@/modules/dashboard/components/low-stock-alerts';
import {
  getInventoryItems,
  getInventoryStats,
  getLowStockAlerts,
  type InventoryItem,
} from '@/modules/dashboard/inventory-queries';

export default async function InventoryPage() {
  const t = await getTranslations('Features.dashboard.inventory');
  const [stats, alerts, items] = await Promise.all([
    getInventoryStats(),
    getLowStockAlerts(),
    getInventoryItems().catch((error: unknown): InventoryItem[] => {
      logError('inventory', 'Inventory table query failed', { cause: errorMessage(error) });
      return [];
    }),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">{t('title')}</h1>
        <p className="text-muted-foreground">{t('description')}</p>
      </div>

      <InventoryStats stats={stats} />

      <LowStockAlerts alerts={alerts} />

      <InventoryTable initialItems={items} />
    </div>
  );
}
