import { getTranslations } from 'next-intl/server';

import { DirectoryPageHeader } from '@/modules/core/components/data-table';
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
      <DirectoryPageHeader
        title={t('title')}
        description={t('description')}
      />

      <InventoryStats stats={stats} />

      <InventoryTable initialItems={items} />

      <LowStockAlerts alerts={alerts} />
    </div>
  );
}
