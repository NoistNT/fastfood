import type { DashboardSummary } from '@/modules/dashboard/summary-queries';

import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('next-intl', () => ({
  useTranslations: (namespace?: string) => (key: string) =>
    namespace ? `${namespace}.${key}` : key,
  useLocale: () => 'en',
}));

import { ActiveQueue } from '@/modules/dashboard/components/active-queue';
import { NeedsAttention } from '@/modules/dashboard/components/needs-attention';
import { OverviewCards } from '@/modules/dashboard/components/overview-cards';
import { OverviewLive } from '@/modules/dashboard/components/overview-live';
import { RecentOrders } from '@/modules/dashboard/components/recent-orders';

const createdAt = new Date('2026-01-15T10:00:00.000Z');

function makeSummary(overrides: Partial<DashboardSummary> = {}): DashboardSummary {
  return {
    ordersToday: 12,
    pending: 2,
    preparing: 3,
    ready: 1,
    completedToday: 6,
    cancelledToday: 1,
    activeQueueTotal: 10,
    activeQueue: [
      {
        id: 'order-111111',
        status: 'pending',
        createdAt,
        contactName: 'Jane Smith',
      },
    ],
    needsAttention: { missingFee: 1, unassignedDriver: 2, lowStock: 3 },
    recentOrders: [
      {
        id: 'order-222222',
        total: 25.5,
        status: 'completed',
        createdAt,
        contactName: 'Alice Johnson',
        orderType: 'delivery',
      },
    ],
    ...overrides,
  };
}

describe('dashboard overview components', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('reconciles today totals with completed and cancelled links', () => {
    render(<OverviewCards summary={makeSummary()} />);

    expect(
      screen.getByRole('link', {
        name: 'Features.dashboard.overview.cards.completed',
      })
    ).toHaveAttribute('href', '/dashboard/orders?status=completed');
    expect(
      screen.getByRole('link', {
        name: 'Features.dashboard.overview.cards.cancelled',
      })
    ).toHaveAttribute('href', '/dashboard/orders?status=cancelled');
    expect(
      screen.getByRole('link', {
        name: /Features.dashboard.overview.cards.pending/,
      })
    ).toHaveAttribute('href', '/dashboard/orders?status=pending');
  });

  it('links active queue rows to their specific order and reports truncation', () => {
    render(
      <ActiveQueue
        orders={makeSummary().activeQueue}
        total={10}
      />
    );

    expect(screen.getByRole('link', { name: /Jane Smith/ })).toHaveAttribute(
      'href',
      '/dashboard/orders?order=order-111111'
    );
    expect(
      screen.getByText('Features.dashboard.overview.activeQueue.showingOldest')
    ).toBeInTheDocument();
    expect(
      screen.getByRole('link', {
        name: 'Features.dashboard.overview.activeQueue.viewAll',
      })
    ).toHaveAttribute('href', '/dashboard/orders');
  });

  it('shows an empty active queue with a new-order CTA', () => {
    render(
      <ActiveQueue
        orders={[]}
        total={0}
      />
    );

    expect(screen.getByText('Features.dashboard.overview.activeQueue.empty')).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'Features.dashboard.orders.newOrder' })
    ).toHaveAttribute('href', '/dashboard/orders/new');
  });

  it('links recent orders with customer context and order type instead of a repeated date', () => {
    render(<RecentOrders orders={makeSummary().recentOrders} />);

    expect(screen.getByText('Alice Johnson')).toBeInTheDocument();
    expect(screen.getByText(/Features\.dashboard\.table\.row\.type\.delivery/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Alice Johnson/ })).toHaveAttribute(
      'href',
      '/dashboard/orders?order=order-222222'
    );
  });

  it('shows an empty recent-orders state with a new-order CTA', () => {
    render(<RecentOrders orders={[]} />);

    expect(screen.getByText('Features.dashboard.overview.recentOrders.empty')).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'Features.dashboard.orders.newOrder' })
    ).toHaveAttribute('href', '/dashboard/orders/new');
  });

  it('keeps low-stock attention scoped and linked to inventory', () => {
    render(<NeedsAttention attention={{ missingFee: 0, unassignedDriver: 0, lowStock: 3 }} />);

    expect(
      screen.getByRole('link', { name: /Features\.dashboard\.overview\.needsAttention\.lowStock/ })
    ).toHaveAttribute('href', '/dashboard/inventory');
  });

  it('manually refreshes the live overview and announces the refreshed time', async () => {
    const user = userEvent.setup();
    const updated = makeSummary({
      activeQueue: [
        {
          id: 'order-333333',
          status: 'preparing',
          createdAt,
          contactName: 'Sam Rivera',
        },
      ],
      preparing: 9,
    });
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: () =>
        Promise.resolve({
          success: true,
          data: {
            ...updated,
            activeQueue: updated.activeQueue.map((order) => ({
              ...order,
              createdAt: order.createdAt.toISOString(),
            })),
            recentOrders: updated.recentOrders.map((order) => ({
              ...order,
              createdAt: order.createdAt.toISOString(),
            })),
          },
        }),
    });
    vi.stubGlobal('fetch', fetchMock);

    render(
      <OverviewLive
        initialSummary={makeSummary()}
        initialUpdatedAt="2026-01-15T10:00:00.000Z"
      />
    );

    await user.click(
      screen.getByRole('button', { name: /Features\.dashboard\.overview\.refresh\.refresh/ })
    );

    await waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith('/api/dashboard/summary', {
        signal: expect.any(AbortSignal),
      })
    );
    expect(await screen.findByText('9')).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent(
      'Features.dashboard.overview.refresh.updatedAt'
    );
  });
});
