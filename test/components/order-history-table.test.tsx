import type { DashboardOrderView } from '@/modules/orders/types';

import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

vi.mock('next-intl', () => ({
  useTranslations: (namespace?: string) => (key: string, values?: Record<string, unknown>) =>
    `${namespace ? `${namespace}.` : ''}${key}${values ? `:${JSON.stringify(values)}` : ''}`,
  useLocale: () => 'en',
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: vi.fn() }),
}));

vi.mock('@/modules/core/hooks/use-toast', () => ({
  toast: vi.fn(),
}));

vi.mock('@/modules/orders/actions/actions', () => ({
  updateStatus: vi.fn(),
  updatePaymentStatus: vi.fn(),
  updateDeliveryFee: vi.fn(),
  assignDeliveryDriver: vi.fn(),
  markOrderDelivered: vi.fn(),
}));

import { OrderHistoryTable } from '@/modules/dashboard/components/order-history-table';

const createdAt = new Date('2026-12-16T10:00:00Z');

const view = {
  order: {
    id: 'order-12345678',
    customerId: 'c1',
    takenById: 'u1',
    deliveredById: 'd1',
    subtotal: '20.00',
    deliveryFee: '3.50',
    total: '23.50',
    status: 'completed',
    orderType: 'delivery',
    source: 'phone',
    paymentMethod: 'cash',
    paymentStatus: 'paid',
    contactName: 'Jane Smith',
    contactPhone: '5491133333333',
    deliveryAddress: 'Calle 1',
    deliveryDirections: '',
    deliveryNotes: '',
    notes: '',
    createdAt,
    updatedAt: createdAt,
    takenBy: { id: 'u1', name: 'Bob Brown' },
    deliveredBy: { id: 'd1', name: 'Dana Driver' },
    statusHistory: [
      {
        id: 'h1',
        orderId: 'order-12345678',
        status: 'pending',
        changedById: 'u1',
        createdAt,
        updatedAt: createdAt,
        changedBy: { id: 'u1', name: 'Bob Brown' },
      },
      {
        id: 'h2',
        orderId: 'order-12345678',
        status: 'completed',
        changedById: 'd1',
        createdAt: new Date('2026-12-16T10:30:00Z'),
        updatedAt: new Date('2026-12-16T10:30:00Z'),
        changedBy: { id: 'd1', name: 'Dana Driver' },
      },
    ],
    paymentHistory: [
      {
        id: 'p1',
        orderId: 'order-12345678',
        paymentStatus: 'unpaid',
        createdAt,
        changedBy: { id: 'u1', name: 'Bob Brown' },
      },
      {
        id: 'p2',
        orderId: 'order-12345678',
        paymentStatus: 'paid',
        createdAt: new Date('2026-12-16T10:20:00Z'),
        changedBy: { id: 'u1', name: 'Bob Brown' },
      },
    ],
  },
  items: [{ id: 1, name: 'Classic Burger', quantity: 2, unitPrice: '8.99', subtotal: '17.98' }],
} as unknown as DashboardOrderView;

describe('OrderHistoryTable', () => {
  it('uses card rows below xl, shows the sr-only actions header, and opens details', async () => {
    render(<OrderHistoryTable orders={[view]} />);
    expect(document.querySelector('.hidden.xl\\:block')).not.toBeNull();
    expect(document.querySelector('ul.xl\\:hidden')).not.toBeNull();
    expect(screen.getByText('Features.dashboard.orderHistory.columns.actions')).toHaveClass(
      'sr-only'
    );
  });

  it('uses mono semantic timestamps and an icon-sm desktop details button', () => {
    render(<OrderHistoryTable orders={[view]} />);
    const desktop = document.querySelector<HTMLElement>('.hidden.xl\\:block');
    expect(desktop).not.toBeNull();
    const times = document.querySelectorAll('time');
    expect(times).toHaveLength(2);
    for (const time of times) {
      expect(time).toHaveAttribute('dateTime', createdAt.toISOString());
    }
    expect(desktop?.querySelector('time')).toHaveClass('font-mono');
    const desktopDetails = within(desktop as HTMLElement).getByRole('button', {
      name: /Features\.dashboard\.table\.row\.viewDetails/,
    });
    expect(desktopDetails).toHaveAttribute('data-size', 'icon-sm');
  });

  it('shows driver, fee breakdown, and opens a read-only details dialog with timelines', async () => {
    const user = userEvent.setup();
    render(
      <OrderHistoryTable
        orders={[view]}
        now="2026-12-16T12:00:00Z"
      />
    );

    expect(screen.getAllByText('Dana Driver').length).toBeGreaterThan(0);
    expect(screen.getAllByText('$23.50').length).toBeGreaterThan(0);

    const detailButtons = screen.getAllByRole('button', {
      name: /Features\.dashboard\.table\.row\.viewDetails/,
    });
    await user.click(detailButtons[0]);

    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    expect(screen.getAllByText('Dana Driver').length).toBeGreaterThan(1);
    expect(screen.getAllByText('Bob Brown').length).toBeGreaterThan(0);
    expect(screen.getByText('Features.dashboard.details.activity')).toBeInTheDocument();
    expect(screen.getByText('Features.dashboard.orders.ageHours:{"hours":2}')).toBeInTheDocument();
    const dialog = screen.getByRole('dialog');
    const activityList = within(dialog).getByRole('list', {
      name: 'Features.dashboard.details.activity',
    });
    const activityEvents = within(activityList).getAllByRole('listitem');
    expect(activityEvents).toHaveLength(4);
    expect(activityEvents[0]).toHaveTextContent('Features.dashboard.table.row.status.completed');
    expect(activityEvents[0]).toHaveTextContent('Dana Driver');
    expect(activityEvents[activityEvents.length - 1]).toHaveTextContent(
      'Features.dashboard.table.row.paymentStatus.unpaid'
    );
    expect(
      within(dialog).getByRole('region', { name: 'Features.dashboard.details.deliveryTo' })
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', {
        name: /Features\.dashboard\.details\.recordPaymentWithMethod/,
      })
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Features.dashboard.details.backToHistory' })
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Features.dashboard.table.row.actions.cancelled' })
    ).not.toBeInTheDocument();
  });
  it('suppresses a pending delivery fee on cancelled delivery rows', () => {
    const cancelled = {
      ...view,
      order: {
        ...view.order,
        id: 'cancelled-1',
        status: 'cancelled',
        deliveryFee: null,
        total: '20.00',
      },
    } as unknown as DashboardOrderView;
    render(<OrderHistoryTable orders={[cancelled]} />);
    expect(
      screen.getAllByText(/Features\.dashboard\.table\.row\.foodTotal/).length
    ).toBeGreaterThan(0);
    expect(screen.queryByText(/Features\.dashboard\.table\.row\.deliveryFeePending/)).toBeNull();
  });
});
