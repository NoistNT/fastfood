import type { DashboardOrderView, OrderStatus } from '@/modules/orders/types';

import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { refreshMock } = vi.hoisted(() => ({ refreshMock: vi.fn() }));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: refreshMock }),
}));

vi.mock('next-intl', () => ({
  useTranslations: (namespace?: string) => (key: string) =>
    namespace ? `${namespace}.${key}` : key,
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
    expect(screen.getByText('Features.dashboard.table.row.deliveryFeePending')).toBeInTheDocument();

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
});
