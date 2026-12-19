import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import {
  ChartSkeleton,
  ForecastCardSkeleton,
  ForecastContentSkeleton,
} from '@/modules/core/ui/skeleton-components/charts';
import {
  CustomerDetailSkeleton,
  CustomersPageSkeleton,
} from '@/modules/core/ui/skeleton-components/customers';
import {
  DashboardCardSkeleton,
  DashboardOverviewSkeleton,
} from '@/modules/core/ui/skeleton-components/dashboard';
import { DeliveryBoardSkeleton } from '@/modules/core/ui/skeleton-components/delivery';
import { InventoryPageSkeleton } from '@/modules/core/ui/skeleton-components/inventory';
import {
  CardSkeleton,
  OrderHistoryPageSkeleton,
  OrderIntakeSkeleton,
  OrdersBoardSkeleton,
} from '@/modules/core/ui/skeleton-components/orders';
import { ProductsPageSkeleton } from '@/modules/core/ui/skeleton-components/products';
import { ReportsPageSkeleton } from '@/modules/core/ui/skeleton-components/reports';
import { StaffPageSkeleton } from '@/modules/core/ui/skeleton-components/staff';
import { DataTableSkeleton, TableSkeleton } from '@/modules/core/ui/skeleton-components/table';

const skeletonFixtures = [
  ['CardSkeleton', CardSkeleton],
  ['ChartSkeleton', ChartSkeleton],
  ['CustomerDetailSkeleton', CustomerDetailSkeleton],
  ['CustomersPageSkeleton', CustomersPageSkeleton],
  ['DashboardCardSkeleton', DashboardCardSkeleton],
  ['DashboardOverviewSkeleton', DashboardOverviewSkeleton],
  ['DataTableSkeleton', DataTableSkeleton],
  ['DeliveryBoardSkeleton', DeliveryBoardSkeleton],
  ['ForecastCardSkeleton', ForecastCardSkeleton],
  ['ForecastContentSkeleton', ForecastContentSkeleton],
  ['InventoryPageSkeleton', InventoryPageSkeleton],
  ['OrderHistoryPageSkeleton', OrderHistoryPageSkeleton],
  ['OrderIntakeSkeleton', OrderIntakeSkeleton],
  ['OrdersBoardSkeleton', OrdersBoardSkeleton],
  ['ProductsPageSkeleton', ProductsPageSkeleton],
  ['ReportsPageSkeleton', ReportsPageSkeleton],
  ['StaffPageSkeleton', StaffPageSkeleton],
  ['TableSkeleton', TableSkeleton],
] as const;

describe('skeleton components', () => {
  it('renders every skeleton from its domain module', () => {
    for (const [name, SkeletonComponent] of skeletonFixtures) {
      const { container, unmount } = render(<SkeletonComponent />);
      expect(container.firstElementChild, name).not.toBeNull();
      unmount();
    }
  });
});
