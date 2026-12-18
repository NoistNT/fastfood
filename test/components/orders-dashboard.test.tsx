import type { DashboardOrderView, OrderStatus } from '@/modules/orders/types';

import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('next/navigation', () => ({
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

  it('shows the day-empty state with Today and New order CTAs', () => {
    renderDashboard([], '2026-12-19');
    expect(screen.getByText('Features.dashboard.orders.noOrdersDay')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Features.dashboard.orders.today' })).toHaveAttribute(
      'href',
      '/dashboard/orders'
    );
    expect(
      screen
        .getAllByRole('link', { name: /newOrder/ })
        .every((link) => link.getAttribute('href') === '/dashboard/orders/new')
    ).toBe(true);
  });
});

afterEach(() => cleanup());
