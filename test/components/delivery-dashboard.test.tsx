import type { DashboardOrderView, OrderStatus } from '@/modules/orders/types';

import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { refreshMock } = vi.hoisted(() => ({ refreshMock: vi.fn() }));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: refreshMock }),
}));

vi.mock('next-intl', () => ({
  useTranslations: (namespace?: string) => (key: string, values?: Record<string, unknown>) => {
    const full = namespace ? `${namespace}.${key}` : key;
    return values ? `${full}:${JSON.stringify(values)}` : full;
  },
  useLocale: () => 'en',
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

import { toast } from '@/modules/core/hooks/use-toast';
import { markOrderDelivered } from '@/modules/orders/actions/actions';
import { DeliveryDashboard } from '@/modules/dashboard/components/delivery-dashboard';

const markDeliveredMock = vi.mocked(markOrderDelivered);
const toastMock = vi.mocked(toast);

function makeView(
  id: string,
  status: OrderStatus,
  deliveryFee: string | null,
  overrides: Record<string, unknown> = {}
): DashboardOrderView {
  const createdAt = new Date('2026-12-16T10:00:00Z');
  return {
    order: {
      id,
      customerId: 'c1',
      takenById: 'u1',
      deliveredById: 'd1',
      subtotal: '20.00',
      deliveryFee,
      total: deliveryFee ? '23.50' : '20.00',
      status,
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
      statusHistory: [],
      paymentHistory: [],
      ...overrides,
    },
    items: [{ id: 1, name: 'Classic Burger', quantity: 2, subtotal: '17.98' }],
  } as unknown as DashboardOrderView;
}

describe('DeliveryDashboard', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    markDeliveredMock.mockResolvedValue({ success: true });
  });

  it('shows assigned active deliveries and lets the driver mark a ready order delivered', async () => {
    const user = userEvent.setup();
    render(
      <DeliveryDashboard
        orders={[
          makeView('ready-order', 'ready', '3.50'),
          makeView('prep-order', 'preparing', null, { contactName: 'Beto' }),
        ]}
      />
    );

    expect(screen.getByText('Features.dashboard.delivery.activeSection')).toBeInTheDocument();
    expect(screen.getByText('Jane Smith')).toBeInTheDocument();
    expect(screen.getByText('Beto')).toBeInTheDocument();
    expect(screen.getByText('Features.dashboard.delivery.feeNotSet')).toBeInTheDocument();

    const buttons = screen.getAllByRole('button', {
      name: 'Features.dashboard.delivery.markDelivered',
    });
    expect(buttons).toHaveLength(1);

    await user.click(buttons[0]);
    const dialog = await screen.findByRole('dialog');
    await user.click(
      within(dialog).getByRole('button', {
        name: 'Features.dashboard.delivery.markDelivered',
      })
    );
    await waitFor(() => expect(markDeliveredMock).toHaveBeenCalledWith('ready-order'));
    expect(toastMock).toHaveBeenCalled();
    expect(refreshMock).toHaveBeenCalled();
  });

  it('summarizes completed deliveries and total fees earned', () => {
    render(
      <DeliveryDashboard
        orders={[
          makeView('done-1', 'completed', '3.50'),
          makeView('done-2', 'completed', '5.00', { contactName: 'Beto' }),
        ]}
      />
    );

    expect(screen.getByText('$8.50')).toBeInTheDocument();
    expect(screen.getByText('$3.50')).toBeInTheDocument();
    expect(screen.getByText('$5.00')).toBeInTheDocument();
    expect(screen.getByText('Features.dashboard.delivery.completedSection')).toBeInTheDocument();
    expect(screen.getByText('Features.dashboard.delivery.emptyActive')).toBeInTheDocument();
  });

  it('sums completed delivery fees in integer cents without float drift', () => {
    render(
      <DeliveryDashboard
        orders={[
          makeView('done-1', 'completed', '0.10'),
          makeView('done-2', 'completed', '0.20', { contactName: 'Beto' }),
        ]}
      />
    );

    expect(screen.getByText('$0.30')).toBeInTheDocument();
  });

  it('shows a destructive toast when marking delivered fails', async () => {
    const user = userEvent.setup();
    markDeliveredMock.mockRejectedValue(new Error('This order is not ready'));
    render(<DeliveryDashboard orders={[makeView('ready-order', 'ready', '3.50')]} />);

    await user.click(
      screen.getByRole('button', { name: 'Features.dashboard.delivery.markDelivered' })
    );
    const dialog = await screen.findByRole('dialog');
    await user.click(
      within(dialog).getByRole('button', {
        name: 'Features.dashboard.delivery.markDelivered',
      })
    );
    await waitFor(() =>
      expect(toastMock).toHaveBeenCalledWith(expect.objectContaining({ variant: 'destructive' }))
    );
    expect(refreshMock).not.toHaveBeenCalled();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(
      within(screen.getByRole('dialog')).getByRole('button', {
        name: 'Features.dashboard.delivery.markDelivered',
      })
    ).toBeEnabled();
  });
  it('orders ready deliveries first, then preparing/pending oldest first', () => {
    render(
      <DeliveryDashboard
        orders={[
          makeView('pending-new', 'pending', '3.50', {
            contactName: 'Pending New',
            createdAt: new Date('2026-12-16T11:00:00Z'),
          }),
          makeView('prep-old', 'preparing', '3.50', {
            contactName: 'Prep Old',
            createdAt: new Date('2026-12-16T09:00:00Z'),
          }),
          makeView('ready-new', 'ready', '3.50', {
            contactName: 'Ready New',
            createdAt: new Date('2026-12-16T12:00:00Z'),
          }),
          makeView('ready-old', 'ready', '3.50', {
            contactName: 'Ready Old',
            createdAt: new Date('2026-12-16T08:00:00Z'),
          }),
        ]}
      />
    );
    const articles = screen.getAllByRole('article');
    expect(articles.map((article) => article.querySelector('h3')?.textContent)).toEqual([
      'Ready Old',
      'Ready New',
      'Prep Old',
      'Pending New',
    ]);
  });

  it('identifies the customer, short order ID, address, directions, and instructions in the delivery confirmation', async () => {
    const user = userEvent.setup();
    render(
      <DeliveryDashboard
        orders={[
          makeView('ready-order-1234', 'ready', '3.50', {
            deliveryDirections: 'Portón verde',
            deliveryNotes: 'Call on arrival',
            notes: 'No onions',
          }),
        ]}
      />
    );
    await user.click(
      screen.getByRole('button', { name: 'Features.dashboard.delivery.markDelivered' })
    );
    const dialog = await screen.findByRole('dialog');
    expect(dialog).toHaveTextContent('Features.dashboard.delivery.confirmDeliveredTitle');
    expect(dialog).toHaveTextContent('"name":"Jane Smith"');
    expect(dialog).toHaveTextContent('"orderId":"READY-OR"');
    expect(dialog).toHaveTextContent('"address":"Calle 1"');
    expect(dialog).toHaveTextContent('Features.dashboard.delivery.confirmDeliveredDirections');
    expect(dialog).toHaveTextContent('"directions":"Portón verde"');
    expect(dialog).toHaveTextContent('"instructions":"Call on arrival"');
  });

  it('shows address directions and delivery instructions distinctly on driver cards', () => {
    render(
      <DeliveryDashboard
        orders={[
          makeView('ready-order', 'ready', '3.50', {
            deliveryDirections: 'Portón verde',
            deliveryNotes: 'Call on arrival',
            notes: 'No onions',
          }),
          makeView('done-order', 'completed', '3.50', {
            contactName: 'Beto',
            deliveryAddress: 'Calle 9',
            deliveryDirections: 'Timbre 2',
            deliveryNotes: 'Leave at door',
            notes: 'Extra cheese',
          }),
        ]}
      />
    );

    expect(screen.getAllByText(/Features\.dashboard\.delivery\.addressDirections/).length).toBe(2);
    expect(screen.getByText('Portón verde')).toBeInTheDocument();
    expect(screen.getByText('Timbre 2')).toBeInTheDocument();
    expect(screen.getAllByText(/Features\.dashboard\.delivery\.deliveryInstructions/).length).toBe(
      2
    );
    expect(screen.getByText('Call on arrival')).toBeInTheDocument();
    expect(screen.getByText('Leave at door')).toBeInTheDocument();
    expect(screen.getAllByText('Features.dashboard.delivery.notes').length).toBeGreaterThanOrEqual(
      1
    );
    expect(screen.getByText('“No onions”')).toBeInTheDocument();
    expect(screen.queryByText('Extra cheese')).not.toBeInTheDocument();

    const kitchenNote = screen.getByText('Features.dashboard.delivery.notes').closest('div');
    expect(kitchenNote).toHaveClass('border-warm-gray', 'bg-muted');
    expect(screen.getByText('Features.dashboard.delivery.earnedPerOrder')).not.toHaveClass(
      'font-mono'
    );
    expect(
      screen.getByText(/Features\.dashboard\.delivery\.deliveredAt/).closest('p')
    ).not.toHaveClass('font-mono');
  });

  it('labels completion time from status history and separates customer payment from earnings', () => {
    const completedAt = new Date('2026-12-16T10:30:00Z');
    const completed = makeView('done-1', 'completed', '3.50', {
      createdAt: new Date('2026-12-16T09:00:00Z'),
      statusHistory: [
        {
          id: 'h1',
          orderId: 'done-1',
          status: 'completed',
          changedById: 'd1',
          createdAt: completedAt,
          updatedAt: completedAt,
          changedBy: { id: 'd1', name: 'Dana Driver' },
        },
      ],
    });
    render(<DeliveryDashboard orders={[completed]} />);
    expect(
      screen.getByText(/Features\.dashboard\.delivery\.deliveredAt:.*10:30/)
    ).toBeInTheDocument();
    expect(screen.getByText('Features.dashboard.delivery.earnedPerOrder')).toBeInTheDocument();
    expect(screen.getByText(/Features\.dashboard\.delivery\.customerPaid/)).toHaveTextContent(
      '$23.50'
    );
    expect(screen.getByText('Features.dashboard.delivery.totalEarned')).toBeInTheDocument();
  });

  it('shows last-updated status, a manual refresh button, and a tappable phone link', async () => {
    const user = userEvent.setup();
    render(<DeliveryDashboard orders={[makeView('ready-order', 'ready', '3.50')]} />);
    expect(screen.getByText(/Features\.dashboard\.delivery\.lastUpdated/)).toBeInTheDocument();
    const phone = screen.getByRole('link', { name: '5491133333333' });
    expect(phone).toHaveAttribute('href', 'tel:5491133333333');
    expect(phone).toHaveClass('min-h-11');
    await user.click(
      screen.getAllByRole('button', { name: 'Features.dashboard.delivery.refresh' })[0]
    );
    expect(refreshMock).toHaveBeenCalled();
  });
});
