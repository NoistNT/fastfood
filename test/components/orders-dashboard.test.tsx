import type { DashboardOrderView, OrderStatus } from '@/modules/orders/types';

import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('next/navigation', () => ({
  usePathname: () => '/dashboard/orders',
  useRouter: () => ({ refresh: vi.fn() }),
}));

vi.mock('next-intl', () => ({
  useTranslations: (namespace?: string) => (key: string, values?: Record<string, unknown>) => {
    const full = namespace ? `${namespace}.${key}` : key;
    return values ? `${full}:${JSON.stringify(values)}` : full;
  },
  useLocale: () => 'en',
}));

vi.mock('@/modules/core/hooks/use-toast', () => ({ toast: vi.fn() }));
vi.mock('@/modules/orders/actions/actions', () => ({
  updateStatus: vi.fn(),
  updatePaymentStatus: vi.fn(),
  updateDeliveryFee: vi.fn(),
  assignDeliveryDriver: vi.fn(),
}));
vi.mock('@/modules/dashboard/components/orders-day-nav', () => ({
  OrdersDayNav: () => <div data-testid="orders-day-nav" />,
}));

import OrdersDashboard from '@/modules/dashboard/components/orders-dashboard';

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

describe('OrdersDashboard', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    storage.clear();
    Object.defineProperty(window, 'localStorage', {
      value: storage,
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
      await screen.findByRole('button', { name: 'Features.dashboard.details.markUnpaid' })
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
    expect(desktopStatus).toHaveAttribute('data-slot', 'select');
    expect(desktopStatus).toHaveClass(
      'h-9',
      'rounded-md',
      'border',
      'border-input',
      'bg-background',
      'px-3',
      'text-sm',
      'outline-none',
      'focus-visible:border-ring',
      'focus-visible:ring-[3px]',
      'focus-visible:ring-ring/50',
      'disabled:opacity-50'
    );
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
});

afterEach(() => cleanup());
