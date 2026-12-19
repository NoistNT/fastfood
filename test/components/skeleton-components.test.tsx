import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import * as Skeletons from '@/modules/core/ui/skeleton-components';
import { ChartSkeleton as ChartsChartSkeleton } from '@/modules/core/ui/skeleton-components/charts';
import { TableSkeleton as TableTableSkeleton } from '@/modules/core/ui/skeleton-components/table';

const skeletonFixtures = [
  ['CardSkeleton', Skeletons.CardSkeleton],
  ['ChartSkeleton', Skeletons.ChartSkeleton],
  ['CustomerDetailSkeleton', Skeletons.CustomerDetailSkeleton],
  ['CustomersPageSkeleton', Skeletons.CustomersPageSkeleton],
  ['DashboardCardSkeleton', Skeletons.DashboardCardSkeleton],
  ['DashboardOverviewSkeleton', Skeletons.DashboardOverviewSkeleton],
  ['DataTableSkeleton', Skeletons.DataTableSkeleton],
  ['DeliveryBoardSkeleton', Skeletons.DeliveryBoardSkeleton],
  ['ForecastCardSkeleton', Skeletons.ForecastCardSkeleton],
  ['ForecastContentSkeleton', Skeletons.ForecastContentSkeleton],
  ['InventoryPageSkeleton', Skeletons.InventoryPageSkeleton],
  ['OrderHistoryPageSkeleton', Skeletons.OrderHistoryPageSkeleton],
  ['OrderIntakeSkeleton', Skeletons.OrderIntakeSkeleton],
  ['OrdersBoardSkeleton', Skeletons.OrdersBoardSkeleton],
  ['ProductsPageSkeleton', Skeletons.ProductsPageSkeleton],
  ['ReportsPageSkeleton', Skeletons.ReportsPageSkeleton],
  ['StaffPageSkeleton', Skeletons.StaffPageSkeleton],
  ['TableSkeleton', Skeletons.TableSkeleton],
] as const;

describe('skeleton components', () => {
  it('exports every skeleton from the barrel and renders each one', () => {
    expect(skeletonFixtures.map(([name]) => name).sort()).toEqual(Object.keys(Skeletons).sort());

    for (const [name, SkeletonComponent] of skeletonFixtures) {
      const { container, unmount } = render(<SkeletonComponent />);
      expect(container.firstElementChild, name).not.toBeNull();
      unmount();
    }
  });

  it('reuses the same client skeletons through domain entry points', () => {
    expect(ChartsChartSkeleton).toBe(Skeletons.ChartSkeleton);
    expect(TableTableSkeleton).toBe(Skeletons.TableSkeleton);

    const barrel = render(<Skeletons.ChartSkeleton />);
    const direct = render(<ChartsChartSkeleton />);
    expect(direct.container.innerHTML).toBe(barrel.container.innerHTML);
  });
});
