import type { DashboardSummary } from '@/modules/dashboard/summary-queries';

import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('next-intl', () => ({
  useTranslations: (namespace?: string) => (key: string, values?: Record<string, unknown>) => {
    const full = namespace ? `${namespace}.${key}` : key;
    if (!values) return full;
    return `${full}:${Object.values(values).join('|')}`;
  },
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

function toWireSummary(summary: DashboardSummary) {
  return {
    ...summary,
    activeQueue: summary.activeQueue.map((order) => ({
      ...order,
      createdAt: order.createdAt.toISOString(),
    })),
    recentOrders: summary.recentOrders.map((order) => ({
      ...order,
      createdAt: order.createdAt.toISOString(),
    })),
  };
}

describe('dashboard overview components', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('reconciles today totals with completed and cancelled status links', () => {
    render(<OverviewCards summary={makeSummary()} />);

    const completed = screen.getByRole('link', {
      name: /Features\.dashboard\.overview\.cards\.completed/,
    });
    const cancelled = screen.getByRole('link', {
      name: /Features\.dashboard\.overview\.cards\.cancelled/,
    });
    expect(completed).toHaveAttribute('href', '/dashboard/orders?status=completed');
    expect(completed).toHaveAttribute('data-slot', 'badge');
    expect(completed).toHaveTextContent('Features.dashboard.overview.cards.completed');
    expect(within(completed).getByText('6')).toHaveClass('font-mono');
    expect(completed).toHaveAccessibleName(expect.stringContaining('6'));
    expect(completed).toHaveClass('text-foreground');
    expect(cancelled).toHaveAttribute('href', '/dashboard/orders?status=cancelled');
    expect(cancelled).toHaveTextContent('Features.dashboard.overview.cards.cancelled');
    expect(within(cancelled).getByText('1')).toHaveClass('font-mono');
    expect(cancelled).toHaveAccessibleName(expect.stringContaining('1'));
    expect(cancelled).toHaveClass('text-destructive');
    expect(
      screen.getByRole('link', {
        name: /Features\.dashboard\.overview\.cards\.pending/,
      })
    ).toHaveAttribute('href', '/dashboard/orders?status=pending');
    // Today's non-cancelled total reconciles with pending + preparing + ready + completed.
    for (const [key, value] of [
      ['ordersToday', '12'],
      ['pending', '2'],
      ['preparing', '3'],
      ['ready', '1'],
    ] as const) {
      const counter = screen.getByRole('link', {
        name: new RegExp(`Features\\.dashboard\\.overview\\.cards\\.${key}`),
      });
      expect(within(counter).getByText(value)).toBeInTheDocument();
    }
  });

  it('opens queue count details from the title info popover with keyboard and Escape', async () => {
    const user = userEvent.setup();
    render(<OverviewCards summary={makeSummary()} />);

    const infoLabel = 'Features.dashboard.overview.queue.infoLabel';
    const trigger = screen.getByRole('button', { name: infoLabel });
    expect(trigger).toHaveAttribute('aria-haspopup', 'dialog');
    expect(trigger).toHaveAttribute('aria-expanded', 'false');

    trigger.focus();
    await user.keyboard('{Enter}');

    const dialog = await screen.findByRole('dialog', { name: infoLabel });
    expect(
      within(dialog).getByText('Features.dashboard.overview.queue.details')
    ).toBeInTheDocument();
    expect(trigger).toHaveAttribute('aria-expanded', 'true');

    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(trigger).toHaveFocus();
  });

  it('links active queue rows to their specific order and reports truncation with one board link', () => {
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
      screen.getByText('Features.dashboard.overview.activeQueue.showingOldest:1|10')
    ).toBeInTheDocument();
    const boardLinks = screen.getAllByRole('link', {
      name: 'Features.dashboard.overview.activeQueue.openBoard',
    });
    expect(boardLinks).toHaveLength(1);
    expect(boardLinks[0]).toHaveAttribute('href', '/dashboard/orders');
  });

  it('keeps one right-aligned board link and no truncation line when the queue is complete', () => {
    render(
      <ActiveQueue
        orders={makeSummary().activeQueue}
        total={1}
      />
    );

    expect(
      screen.queryByText('Features.dashboard.overview.activeQueue.showingOldest:1|1')
    ).not.toBeInTheDocument();
    const boardLinks = screen.getAllByRole('link', {
      name: 'Features.dashboard.overview.activeQueue.openBoard',
    });
    expect(boardLinks).toHaveLength(1);
    expect(boardLinks[0]).toHaveAttribute('href', '/dashboard/orders');
    expect(boardLinks[0]).toHaveClass('ml-auto');
  });

  it('places the Oldest badge in the right metadata group for only the first queue row', () => {
    render(
      <ActiveQueue
        orders={[
          ...makeSummary().activeQueue,
          {
            id: 'order-444444',
            status: 'ready',
            createdAt,
            contactName: 'Sam Rivera',
          },
        ]}
        total={2}
      />
    );

    const oldestKey = 'Features.dashboard.overview.activeQueue.oldest';
    const oldestBadges = screen.getAllByText(oldestKey);
    expect(oldestBadges).toHaveLength(1);

    const firstRow = screen.getByRole('link', { name: /Jane Smith/ });
    const secondRow = screen.getByRole('link', { name: /Sam Rivera/ });
    const oldestBadge = within(firstRow).getByText(oldestKey);
    const metadata = oldestBadge.parentElement;
    expect(metadata).toHaveClass(
      'flex',
      'shrink-0',
      'flex-col-reverse',
      'items-end',
      'gap-1.5',
      'sm:flex-row',
      'sm:items-center',
      'sm:gap-2'
    );
    expect(
      within(metadata as HTMLElement).getByText('Features.dashboard.table.row.status.pending')
    ).toBeInTheDocument();

    const customerName = within(firstRow).getByText('Jane Smith');
    expect(customerName).toHaveClass('truncate');
    expect(customerName.closest('p')).not.toContainElement(oldestBadge);
    expect(firstRow).toHaveAccessibleName(/Features\.dashboard\.overview\.activeQueue\.oldest/);
    expect(secondRow).not.toHaveAccessibleName(
      /Features\.dashboard\.overview\.activeQueue\.oldest/
    );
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
    expect(
      screen.queryByRole('link', {
        name: 'Features.dashboard.overview.activeQueue.openBoard',
      })
    ).not.toBeInTheDocument();
  });

  it('links recent orders with customer context and order type instead of a repeated date', () => {
    render(<RecentOrders orders={makeSummary().recentOrders} />);

    expect(screen.getByText('Alice Johnson')).toBeInTheDocument();
    const typeMeta = screen
      .getByText(/Features\.dashboard\.table\.row\.type\.delivery/)
      .closest('p');
    expect(typeMeta).not.toHaveClass('font-mono');
    expect(typeMeta?.querySelector('span')).toHaveClass('font-mono');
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

  it('opens needs attention details from the title info popover', async () => {
    const user = userEvent.setup();
    render(<NeedsAttention attention={{ missingFee: 1, unassignedDriver: 0, lowStock: 0 }} />);

    const infoLabel = 'Features.dashboard.overview.needsAttention.infoLabel';
    await user.click(screen.getByRole('button', { name: infoLabel }));

    const dialog = await screen.findByRole('dialog', { name: infoLabel });
    expect(
      within(dialog).getByText('Features.dashboard.overview.needsAttention.details')
    ).toBeInTheDocument();
  });

  it('offers an open-board CTA when nothing needs attention', () => {
    render(<NeedsAttention attention={{ missingFee: 0, unassignedDriver: 0, lowStock: 0 }} />);

    expect(
      screen.getByText('Features.dashboard.overview.needsAttention.allClear')
    ).toBeInTheDocument();
    expect(
      screen.getByRole('link', {
        name: 'Features.dashboard.overview.needsAttention.openBoard',
      })
    ).toHaveAttribute('href', '/dashboard/orders');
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
          data: toWireSummary(updated),
        }),
    });
    vi.stubGlobal('fetch', fetchMock);

    const { container } = render(
      <OverviewLive
        initialSummary={makeSummary()}
        initialUpdatedAt="2026-01-15T10:00:00.000Z"
      />
    );

    const updatedTime = container.querySelector('time');
    expect(updatedTime).toHaveAttribute('dateTime', '2026-01-15T10:00:00.000Z');
    expect(updatedTime).toHaveTextContent('Features.dashboard.overview.refresh.updatedAt');
    expect(updatedTime).toHaveClass('tabular-nums');
    expect(updatedTime?.previousElementSibling).toHaveAttribute('aria-hidden', 'true');
    expect(updatedTime?.previousElementSibling).toHaveClass('size-3.5');

    const refreshButton = screen.getByRole('button', {
      name: /Features\.dashboard\.overview\.refresh\.refresh/,
    });
    expect(refreshButton).toHaveClass('[&_svg]:size-3.5');
    expect(refreshButton.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');

    await user.click(refreshButton);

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

  it('does not announce a stale updated time when manual refresh fails', async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn().mockResolvedValue({
      ok: false,
      status: 503,
      json: () =>
        Promise.resolve({
          success: false,
          error: { code: 'INTERNAL_ERROR', message: 'Failed to fetch dashboard data' },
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

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Features.dashboard.overview.refresh.failed');
    expect(
      within(alert).getByRole('button', {
        name: 'Features.dashboard.overview.refresh.retry',
      })
    ).toBeInTheDocument();
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
  });

  it('polls every 20s while visible and pauses while the tab is hidden', async () => {
    vi.useFakeTimers({ now: new Date('2026-01-15T10:00:00.000Z') });
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: () => Promise.resolve({ success: true, data: toWireSummary(makeSummary()) }),
    });
    vi.stubGlobal('fetch', fetchMock);
    const { unmount } = render(
      <OverviewLive
        initialSummary={makeSummary()}
        initialUpdatedAt="2026-01-15T10:00:00.000Z"
      />
    );

    try {
      expect(fetchMock).not.toHaveBeenCalled();
      await act(async () => {
        await vi.advanceTimersByTimeAsync(20_000);
      });
      expect(fetchMock).toHaveBeenCalledTimes(1);

      Object.defineProperty(document, 'visibilityState', {
        configurable: true,
        value: 'hidden',
      });
      window.dispatchEvent(new Event('visibilitychange'));
      await act(async () => {
        await vi.advanceTimersByTimeAsync(20_000);
      });
      expect(fetchMock).toHaveBeenCalledTimes(1);
    } finally {
      unmount();
      Object.defineProperty(document, 'visibilityState', {
        configurable: true,
        value: 'visible',
      });
      vi.useRealTimers();
    }
  });
});
