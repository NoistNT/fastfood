import type { DashboardOrderView, OrderStatus } from '@/modules/orders/types';
import type { ReactNode } from 'react';

import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('next/navigation', () => ({
  usePathname: () => '/dashboard/orders',
  useRouter: () => ({ refresh: vi.fn() }),
}));

vi.mock('next-intl', () => ({
  useTranslations: (namespace?: string) => {
    const fullKey = (key: string) => (namespace ? `${namespace}.${key}` : key);
    const translate = (key: string, values?: Record<string, unknown>) => {
      const full = fullKey(key);
      return values ? `${full}:${JSON.stringify(values)}` : full;
    };
    translate.rich = (key: string, values: Record<string, unknown>) => {
      const mono = values.mono as ((chunks: unknown) => ReactNode) | undefined;
      const amount = values.amount as ((chunks: unknown) => ReactNode) | undefined;
      const plain = Object.fromEntries(
        Object.entries(values).filter(([, value]) => typeof value !== 'function')
      );
      const rendered: ReactNode[] = [];
      if (mono && plain.age !== undefined) rendered.push(mono(plain.age));
      if (amount && plain.fee !== undefined) rendered.push(amount(plain.fee));
      return (
        <>
          {`${fullKey(key)}:${JSON.stringify(plain)}`}
          {rendered.map((part, index) => (
            <span key={index}>{part}</span>
          ))}
        </>
      );
    };
    return translate;
  },
  useLocale: () => 'en',
}));

vi.mock('@/modules/core/hooks/use-toast', () => ({ toast: vi.fn() }));
vi.mock('@/modules/orders/actions/actions', () => ({
  updateStatus: vi.fn(),
  updatePaymentStatus: vi.fn(),
  updateDeliveryFee: vi.fn(),
  assignDeliveryDriver: vi.fn(),
  markOrderDelivered: vi.fn(),
}));
vi.mock('@/modules/dashboard/components/orders-day-nav', () => ({
  OrdersDayNav: () => <div data-testid="orders-day-nav" />,
}));

import { toast } from '@/modules/core/hooks/use-toast';
import { updateStatus } from '@/modules/orders/actions/actions';
import OrdersDashboard from '@/modules/dashboard/components/orders-dashboard';
import { chooseOption } from '@/test/utils/select';

function makeView(id: string, status: OrderStatus = 'pending'): DashboardOrderView {
  const createdAt = new Date('2026-12-20T10:00:00Z');
  return {
    order: {
      id,
      customerId: 'c1',
      takenById: 'u1',
      deliveredById: null,
      subtotal: '21.97',
      deliveryFee: '0.00',
      total: '21.97',
      status,
      orderType: 'pickup',
      source: 'phone',
      paymentMethod: 'cash',
      paymentStatus: 'paid',
      contactName: 'Jane Smith',
      contactPhone: '5491133333333',
      deliveryAddress: '',
      deliveryDirections: '',
      deliveryNotes: '',
      notes: '',
      createdAt,
      updatedAt: createdAt,
      takenBy: { id: 'u1', name: 'Bob Brown' },
      deliveredBy: null,
      statusHistory: [],
      paymentHistory: [],
    },
    items: [{ id: 1, name: 'Classic Burger', quantity: 2, subtotal: '17.98' }],
  } as unknown as DashboardOrderView;
}

function renderDashboard(orders: DashboardOrderView[], selectedDay = '2026-12-20') {
  return render(
    <OrdersDashboard
      orders={orders}
      drivers={[]}
      isAdmin={false}
      selectedDay={selectedDay}
      todayKey="2026-12-20"
      now="2026-12-20T12:00:00.000Z"
    />
  );
}

const storage = vi.hoisted(() => {
  const values = new Map<string, string>();
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => {
      values.set(key, value);
    },
    removeItem: (key: string) => {
      values.delete(key);
    },
    clear: () => values.clear(),
  };
});

const sessionStore = vi.hoisted(() => {
  const values = new Map<string, string>();
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => {
      values.set(key, value);
    },
    removeItem: (key: string) => {
      values.delete(key);
    },
    clear: () => values.clear(),
  };
});

describe('OrdersDashboard', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    storage.clear();
    sessionStore.clear();
    window.history.replaceState(null, '', '/');
    Object.defineProperty(window, 'localStorage', {
      value: storage,
      configurable: true,
    });
    Object.defineProperty(window, 'sessionStorage', {
      value: sessionStore,
      configurable: true,
    });
    Object.defineProperty(window, 'matchMedia', {
      value: vi.fn().mockImplementation((query: string) => ({
        matches: query.includes('min-width: 1024px'),
        media: query,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      })),
      configurable: true,
    });
  });

  it('defaults to grid and persists the list view preference', async () => {
    const user = userEvent.setup();
    const { unmount } = renderDashboard([makeView('o1'), makeView('o2')]);

    expect(document.querySelectorAll('article[data-layout="grid"]')).toHaveLength(2);

    await user.click(screen.getByRole('button', { name: 'Features.dashboard.orders.viewList' }));
    expect(document.querySelectorAll('article[data-layout="list"]')).toHaveLength(2);
    expect(window.localStorage.getItem('fastfood.orders.view')).toBe('list');

    unmount();
    renderDashboard([makeView('o1')]);
    expect(document.querySelectorAll('article[data-layout="list"]')).toHaveLength(1);
    expect(
      screen.getByRole('button', { name: 'Features.dashboard.orders.viewList' })
    ).toHaveAttribute('aria-pressed', 'true');
  });

  it('hydrates URL filters and applies the attention filter', () => {
    const pickup = makeView('pickup-1');
    const delivery = makeView('delivery-1', 'preparing');
    delivery.order.contactName = 'Alice Delivery';
    delivery.order.orderType = 'delivery';
    delivery.order.deliveryFee = null;

    render(
      <OrdersDashboard
        orders={[pickup, delivery]}
        drivers={[]}
        isAdmin={false}
        selectedDay="2026-12-20"
        todayKey="2026-12-20"
        initialStatus="preparing"
        initialAttention="missing_fee"
        now="2026-12-20T12:00:00.000Z"
      />
    );

    expect(screen.getByText('Alice Delivery')).toBeInTheDocument();
    expect(screen.queryByText('Jane Smith')).not.toBeInTheDocument();
  });

  it('filters by search and keeps an updated order patch scoped to that order', async () => {
    const user = userEvent.setup();
    const first = makeView('order-1');
    first.order.contactName = 'Jane Smith';
    const second = makeView('order-2');
    second.order.contactName = 'Alice Delivery';
    renderDashboard([first, second]);

    const searchInput = screen.getByRole('searchbox', {
      name: 'Features.dashboard.orders.searchPlaceholder',
    });
    await user.type(searchInput, 'Alice');
    expect(screen.getByText('Alice Delivery')).toBeInTheDocument();
    expect(screen.queryByText('Jane Smith')).not.toBeInTheDocument();

    await user.clear(searchInput);
    await user.click(
      screen.getAllByRole('button', { name: /Features\.dashboard\.orders\.orderActionsFor/ })[0]
    );
    await user.click(
      await screen.findByRole('menuitem', {
        name: 'Features.dashboard.table.row.viewDetails',
      })
    );
    await user.click(
      await screen.findByRole('button', { name: 'Features.dashboard.details.moreActions' })
    );
    await user.click(
      await screen.findByRole('menuitem', { name: 'Features.dashboard.details.markUnpaid' })
    );

    await waitFor(() => {
      const articles = document.querySelectorAll('article');
      expect(articles[0].textContent).toContain(
        'Features.dashboard.table.row.paymentStatus.unpaid'
      );
      expect(articles[1].textContent).toContain('Features.dashboard.table.row.paymentStatus.paid');
    });
  });

  it('shows the day-empty state with a New order CTA and no duplicate Today link', () => {
    renderDashboard([], '2026-12-19');
    expect(screen.getByText('Features.dashboard.orders.noOrdersDay')).toBeInTheDocument();
    expect(
      screen.queryByRole('link', { name: 'Features.dashboard.orders.today' })
    ).not.toBeInTheDocument();
    expect(
      screen
        .getAllByRole('link', { name: /newOrder/ })
        .every((link) => link.getAttribute('href') === '/dashboard/orders/new')
    ).toBe(true);
  });

  it('renders the shared select primitive with responsive full width on mobile', async () => {
    const user = userEvent.setup();
    const { unmount } = renderDashboard([makeView('o1')]);
    const desktopStatus = screen.getByLabelText('Features.dashboard.orders.statusFilter');
    expect(desktopStatus.tagName).toBe('BUTTON');
    expect(desktopStatus).toHaveAttribute('data-slot', 'select');
    expect(desktopStatus).toHaveAttribute('aria-haspopup', 'listbox');
    expect(desktopStatus).not.toHaveClass('w-full');
    unmount();

    Object.defineProperty(window, 'matchMedia', {
      value: vi.fn().mockImplementation((query: string) => ({
        matches: false,
        media: query,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      })),
      configurable: true,
    });
    renderDashboard([makeView('o1')]);
    await user.click(screen.getByRole('button', { name: 'Features.dashboard.orders.filters' }));
    const sheet = await screen.findByRole('dialog');
    const mobileStatus = within(sheet).getByLabelText('Features.dashboard.orders.statusFilter');
    expect(mobileStatus).toHaveAttribute('data-slot', 'select');
    expect(mobileStatus).toHaveClass('w-full');
  });
  it('renders status lanes with counts, oldest waiting, and Finished split counts in grid, list, and sub-lg', async () => {
    const user = userEvent.setup();
    const pending = makeView('pending-1', 'pending');
    pending.order.createdAt = new Date('2026-12-20T10:00:00Z');
    pending.order.contactName = 'Pending One';
    const preparing = makeView('preparing-1', 'preparing');
    preparing.order.createdAt = new Date('2026-12-20T11:00:00Z');
    preparing.order.contactName = 'Preparing One';
    const ready = makeView('ready-1', 'ready');
    ready.order.createdAt = new Date('2026-12-20T11:30:00Z');
    ready.order.contactName = 'Ready One';
    const completed = makeView('completed-1', 'completed');
    completed.order.createdAt = new Date('2026-12-20T09:00:00Z');
    completed.order.contactName = 'Completed One';
    const cancelled = makeView('cancelled-1', 'cancelled');
    cancelled.order.createdAt = new Date('2026-12-20T09:30:00Z');
    cancelled.order.contactName = 'Cancelled One';
    const orders = [pending, preparing, ready, completed, cancelled];
    const names = orders.map((view) => view.order.contactName);

    const { unmount } = renderDashboard(orders);
    for (const status of ['pending', 'preparing', 'ready']) {
      const lane = screen.getByRole('region', {
        name: `Features.dashboard.table.row.status.${status}`,
      });
      expect(lane).toBeInTheDocument();
    }
    expect(screen.getAllByText(/Features\.dashboard\.orders\.oldestWaiting/)).toHaveLength(3);
    expect(screen.getByText(/Features\.dashboard\.orders\.finishedCounts/)).toHaveTextContent(
      '"total":2,"completed":1,"cancelled":1'
    );
    expect(screen.getByText(/Features\.dashboard\.orders\.oldestFinished/)).toBeInTheDocument();
    for (const name of names) expect(screen.getByText(name)).toBeInTheDocument();
    expect(document.querySelectorAll('article')).toHaveLength(5);

    const pendingLane = screen.getByRole('region', {
      name: 'Features.dashboard.table.row.status.pending',
    });
    // Lane header chip plus the card's permanent chip (duplication accepted
    // until the dashboard follow-up reconciles lane headers).
    expect(
      within(pendingLane).getAllByText('Features.dashboard.table.row.status.pending')
    ).toHaveLength(2);
    const pendingArticle = pendingLane.querySelector('article');
    expect(pendingArticle?.textContent).toContain('Features.dashboard.table.row.status.pending');
    const completedArticle = Array.from(document.querySelectorAll('article')).find((article) =>
      article.textContent?.includes('Completed One')
    );
    expect(completedArticle?.textContent).toContain(
      'Features.dashboard.table.row.status.completed'
    );

    await user.click(screen.getByRole('button', { name: 'Features.dashboard.orders.viewList' }));
    for (const status of ['pending', 'preparing', 'ready']) {
      expect(
        screen.getByRole('region', { name: `Features.dashboard.table.row.status.${status}` })
      ).toBeInTheDocument();
    }
    expect(document.querySelectorAll('article[data-layout="list"]')).toHaveLength(5);
    for (const name of names) expect(screen.getByText(name)).toBeInTheDocument();

    unmount();
    Object.defineProperty(window, 'matchMedia', {
      value: vi.fn().mockImplementation((query: string) => ({
        matches: false,
        media: query,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      })),
      configurable: true,
    });
    renderDashboard(orders);
    for (const status of ['pending', 'preparing', 'ready']) {
      expect(
        screen.getByRole('region', { name: `Features.dashboard.table.row.status.${status}` })
      ).toBeInTheDocument();
    }
    expect(screen.getAllByText(/Features\.dashboard\.orders\.oldestWaiting/)).toHaveLength(3);
    expect(document.querySelectorAll('article[data-layout="list"]')).toHaveLength(5);
    for (const name of names) expect(screen.getByText(name)).toBeInTheDocument();
  });

  it('toasts successful status changes', async () => {
    const user = userEvent.setup();
    vi.mocked(updateStatus).mockResolvedValueOnce({ success: true });
    renderDashboard([makeView('o1')]);

    await user.click(
      screen.getByRole('button', { name: 'Features.dashboard.table.row.actions.preparing' })
    );

    await waitFor(() =>
      expect(toast).toHaveBeenCalledWith(
        expect.objectContaining({
          description: expect.stringContaining('Features.dashboard.orders.statusUpdated'),
        })
      )
    );
  });

  it('moves focus to the card article after a card action changes its lane', async () => {
    const user = userEvent.setup();
    vi.mocked(updateStatus).mockResolvedValueOnce({ success: true });
    renderDashboard([makeView('order-1', 'pending')]);

    await user.click(
      screen.getByRole('button', { name: 'Features.dashboard.table.row.actions.preparing' })
    );

    await waitFor(() => {
      const article = document.querySelector('article[data-order-id="order-1"]');
      expect(article).toBeInTheDocument();
      expect(article).toHaveFocus();
    });
  });

  it('opens Finished and keeps focus in the moved card after a terminal status change', async () => {
    const user = userEvent.setup();
    vi.mocked(updateStatus).mockResolvedValueOnce({ success: true });
    const target = makeView('order-1', 'pending');
    target.order.contactName = 'Cancel Me';
    renderDashboard([target, makeView('order-2', 'pending')]);

    await user.click(
      screen.getAllByRole('button', { name: /Features\.dashboard\.orders\.orderActionsFor/ })[0]
    );
    await user.click(
      await screen.findByRole('menuitem', {
        name: 'Features.dashboard.table.row.actions.cancelled',
      })
    );
    const confirm = await screen.findByRole('dialog');
    await user.click(
      within(confirm).getByRole('button', {
        name: 'Features.dashboard.table.row.actions.cancelled',
      })
    );

    await waitFor(() => {
      const article = document.querySelector('article[data-order-id="order-1"]');
      expect(article).toBeInTheDocument();
      expect(article?.closest('details')).toHaveAttribute('open');
      expect(article === document.activeElement || article?.contains(document.activeElement)).toBe(
        true
      );
    });
  });

  it('falls back to the board heading when a status change filters the card out', async () => {
    const user = userEvent.setup();
    vi.mocked(updateStatus).mockResolvedValueOnce({ success: true });
    render(
      <OrdersDashboard
        orders={[makeView('order-1', 'pending')]}
        drivers={[]}
        isAdmin={false}
        selectedDay="2026-12-20"
        todayKey="2026-12-20"
        initialStatus="pending"
        now="2026-12-20T12:00:00.000Z"
      />
    );

    await user.click(
      screen.getByRole('button', { name: 'Features.dashboard.table.row.actions.preparing' })
    );

    await waitFor(() => expect(screen.queryByText('Jane Smith')).not.toBeInTheDocument());
    expect(screen.getByRole('heading', { name: 'Features.dashboard.orders.title' })).toHaveFocus();
  });

  it('opens details from ?order=<id> and keeps the URL query in sync on open and close', async () => {
    const user = userEvent.setup();
    const replaceStateSpy = vi.spyOn(window.history, 'replaceState');
    const replaceState = replaceStateSpy.getMockImplementation();
    replaceStateSpy.mockImplementation(() => undefined);
    const first = makeView('order-1');
    first.order.contactName = 'Jane Smith';
    const second = makeView('order-2');
    second.order.contactName = 'Alice Delivery';

    const { unmount } = render(
      <OrdersDashboard
        orders={[first, second]}
        drivers={[]}
        isAdmin={false}
        selectedDay="2026-12-20"
        todayKey="2026-12-20"
        initialOrderId="order-2"
        now="2026-12-20T12:00:00.000Z"
      />
    );
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    unmount();

    renderDashboard([first, second]);
    await user.click(
      screen.getAllByRole('button', { name: /Features\.dashboard\.orders\.orderActionsFor/ })[1]
    );
    await user.click(
      await screen.findByRole('menuitem', { name: 'Features.dashboard.table.row.viewDetails' })
    );
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    expect(replaceStateSpy).toHaveBeenLastCalledWith(
      null,
      '',
      expect.stringContaining('order=order-2')
    );
    await user.click(screen.getByRole('button', { name: 'Components.common.close' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(replaceStateSpy).toHaveBeenLastCalledWith(null, '', '/dashboard/orders');
    if (replaceState) replaceStateSpy.mockImplementation(replaceState);
    replaceStateSpy.mockRestore();
  });

  it('closes client-opened details on day navigation and absent deep-link ids', async () => {
    const user = userEvent.setup();
    const first = makeView('order-1');
    first.order.contactName = 'Jane Smith';
    const second = makeView('order-2');
    second.order.contactName = 'Alice Delivery';
    const { rerender } = renderDashboard([first, second], '2026-12-20');

    await user.click(
      screen.getAllByRole('button', { name: /Features\.dashboard\.orders\.orderActionsFor/ })[1]
    );
    await user.click(
      await screen.findByRole('menuitem', { name: 'Features.dashboard.table.row.viewDetails' })
    );
    expect(await screen.findByRole('dialog')).toBeInTheDocument();

    rerender(
      <OrdersDashboard
        orders={[first, second]}
        drivers={[]}
        isAdmin={false}
        selectedDay="2026-12-19"
        todayKey="2026-12-20"
        now="2026-12-20T12:00:00.000Z"
      />
    );
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    rerender(
      <OrdersDashboard
        orders={[first, second]}
        drivers={[]}
        isAdmin={false}
        selectedDay="2026-12-20"
        todayKey="2026-12-20"
        now="2026-12-20T12:00:00.000Z"
      />
    );
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    rerender(
      <OrdersDashboard
        orders={[first, second]}
        drivers={[]}
        isAdmin={false}
        selectedDay="2026-12-20"
        todayKey="2026-12-20"
        initialOrderId="missing-order"
        now="2026-12-20T12:00:00.000Z"
      />
    );
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(window.location.search).not.toContain('order=');
  });

  it('applies draft filters from the toolbar and attention select with active chips', async () => {
    const user = userEvent.setup();
    const replaceStateSpy = vi
      .spyOn(window.history, 'replaceState')
      .mockImplementation(() => undefined);
    const pickup = makeView('pickup-1', 'preparing');
    pickup.order.contactName = 'Pickup Order';
    const delivery = makeView('delivery-1', 'preparing');
    delivery.order.contactName = 'Missing Fee Order';
    delivery.order.orderType = 'delivery';
    delivery.order.deliveryFee = null;
    renderDashboard([pickup, delivery]);

    expect(screen.getByText('Pickup Order')).toBeInTheDocument();
    expect(screen.getByText('Missing Fee Order')).toBeInTheDocument();

    await chooseOption(
      user,
      screen.getByLabelText('Features.dashboard.orders.statusFilter'),
      'Features.dashboard.table.row.status.preparing'
    );
    expect(replaceStateSpy).not.toHaveBeenCalled();

    await chooseOption(
      user,
      screen.getByLabelText('Features.dashboard.orders.attentionFilter'),
      'Features.dashboard.orders.attention.missing_fee'
    );
    await user.click(screen.getByRole('button', { name: 'Features.dashboard.orders.apply' }));
    expect(replaceStateSpy).toHaveBeenCalledWith(
      null,
      '',
      expect.stringContaining('attention=missing_fee')
    );
    expect(screen.getByText('Missing Fee Order')).toBeInTheDocument();
    expect(screen.queryByText('Pickup Order')).not.toBeInTheDocument();
    const removeChip = screen.getByRole('button', {
      name: 'Features.dashboard.orders.removeFilter:{"filter":"Features.dashboard.orders.attention.missing_fee"}',
    });
    expect(removeChip).toBeInTheDocument();
    await user.click(removeChip);
    expect(screen.getByText('Pickup Order')).toBeInTheDocument();
    expect(screen.getByText('Missing Fee Order')).toBeInTheDocument();
    replaceStateSpy.mockRestore();
  });

  it('preserves existing history state while syncing filter URLs', async () => {
    const user = userEvent.setup();
    const routerState = { marker: 'router' };
    window.history.replaceState(routerState, '', '/dashboard/orders');
    const replaceStateSpy = vi
      .spyOn(window.history, 'replaceState')
      .mockImplementation(() => undefined);
    renderDashboard([makeView('order-1')]);

    await chooseOption(
      user,
      screen.getByLabelText('Features.dashboard.orders.statusFilter'),
      'Features.dashboard.table.row.status.preparing'
    );
    await user.click(screen.getByRole('button', { name: 'Features.dashboard.orders.apply' }));

    expect(replaceStateSpy).toHaveBeenLastCalledWith(
      routerState,
      '',
      '/dashboard/orders?status=preparing'
    );
    replaceStateSpy.mockRestore();
    window.history.replaceState(null, '', '/dashboard/orders');
  });

  it('keeps the board search term when navigating to another day', async () => {
    const user = userEvent.setup();
    const first = makeView('order-1');
    first.order.contactName = 'Jane Smith';
    const second = makeView('order-2');
    second.order.contactName = 'Alice Delivery';
    const { rerender } = renderDashboard([first, second], '2026-12-20');

    const search = screen.getByRole('searchbox', {
      name: 'Features.dashboard.orders.searchPlaceholder',
    });
    await user.type(search, 'Alice');
    expect(screen.queryByText('Jane Smith')).not.toBeInTheDocument();

    rerender(
      <OrdersDashboard
        orders={[first, second]}
        drivers={[]}
        isAdmin={false}
        selectedDay="2026-12-19"
        todayKey="2026-12-20"
        now="2026-12-20T12:00:00.000Z"
      />
    );
    expect(
      screen.getByRole('searchbox', {
        name: 'Features.dashboard.orders.searchPlaceholder',
      })
    ).toHaveValue('Alice');
    expect(screen.getByText('Alice Delivery')).toBeInTheDocument();
    expect(screen.queryByText('Jane Smith')).not.toBeInTheDocument();
  });
});

afterEach(() => cleanup());
