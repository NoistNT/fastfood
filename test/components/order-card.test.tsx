import type { DashboardOrderView, OrderStatus } from '@/modules/orders/types';

import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('next-intl', () => ({
  useTranslations: (namespace?: string) => (key: string, values?: Record<string, unknown>) => {
    const full = namespace ? `${namespace}.${key}` : key;
    return values ? `${full}:${JSON.stringify(values)}` : full;
  },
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

vi.mock('@/modules/orders/components/order-details-dialog', () => ({
  OrderDetailsDialog: ({ open }: { open?: boolean }) =>
    open ? <div role="dialog">details dialog</div> : null,
}));

import { updateStatus } from '@/modules/orders/actions/actions';
import { toast } from '@/modules/core/hooks/use-toast';
import { OrderCard } from '@/modules/dashboard/components/order-card';

function makeView(
  status: OrderStatus,
  overrides: Record<string, unknown> = {}
): DashboardOrderView {
  const createdAt = new Date('2026-12-16T10:00:00Z');
  return {
    order: {
      id: 'order-123456',
      customerId: 'c1',
      takenById: 'u1',
      subtotal: '17.98',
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
      statusHistory: [
        { id: 'h1', orderId: 'order-123456', status, createdAt, updatedAt: createdAt },
      ],
      ...overrides,
    },
    items: [{ id: 1, name: 'Classic Burger', quantity: 2, subtotal: '17.98' }],
  } as unknown as DashboardOrderView;
}

describe('OrderCard', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('shows one status badge, channel icon, payment, and the next kitchen action for active orders', () => {
    render(
      <OrderCard
        view={makeView('pending')}
        onUpdated={vi.fn()}
      />
    );

    expect(screen.getAllByText('Features.dashboard.table.row.status.pending')).toHaveLength(1);
    expect(
      screen.getByRole('img', { name: 'Features.dashboard.table.row.source.phone' })
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Features\.dashboard\.table\.row\.paymentStatus\.paid/)
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Features.dashboard.table.row.actions.preparing' })
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Features.dashboard.table.row.actions.cancelled' })
    ).not.toBeInTheDocument();
    expect(screen.queryByText(/Bob Brown/)).not.toBeInTheDocument();
  });

  it('turns the primary action into add delivery fee when a fee blocks the next status', async () => {
    const user = userEvent.setup();
    render(
      <OrderCard
        view={makeView('preparing', {
          orderType: 'delivery',
          deliveryFee: null,
          total: '20.00',
        })}
        onUpdated={vi.fn()}
      />
    );

    expect(
      screen.queryByRole('button', { name: 'Features.dashboard.table.row.actions.ready' })
    ).not.toBeInTheDocument();
    const addFeeButton = screen.getByRole('button', {
      name: 'Features.dashboard.table.row.actions.addDeliveryFee',
    });
    addFeeButton.focus();
    await user.keyboard('{Enter}');
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    expect(updateStatus).not.toHaveBeenCalled();
  });

  it('turns the primary action into assign driver when a driver blocks completion', async () => {
    const user = userEvent.setup();
    render(
      <OrderCard
        view={makeView('ready', {
          orderType: 'delivery',
          deliveryFee: '3.50',
          total: '23.50',
        })}
        onUpdated={vi.fn()}
      />
    );

    expect(
      screen.queryByRole('button', { name: 'Features.dashboard.table.row.actions.completed' })
    ).not.toBeInTheDocument();
    await user.click(
      screen.getByRole('button', { name: 'Features.dashboard.table.row.actions.assignDriver' })
    );
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    expect(updateStatus).not.toHaveBeenCalled();
  });

  it('requires confirmation before cancelling an order', async () => {
    const user = userEvent.setup();
    const onUpdated = vi.fn();
    render(
      <OrderCard
        view={makeView('pending')}
        onUpdated={onUpdated}
      />
    );

    await user.click(screen.getByRole('button', { name: /orderActionsFor/ }));
    await user.click(
      await screen.findByRole('menuitem', {
        name: 'Features.dashboard.table.row.actions.cancelled',
      })
    );

    expect(updateStatus).not.toHaveBeenCalled();
    const dialog = await screen.findByRole('dialog');
    await user.click(
      within(dialog).getByRole('button', {
        name: 'Features.dashboard.table.row.actions.cancelled',
      })
    );
    await waitFor(() => expect(updateStatus).toHaveBeenCalledWith('order-123456', 'cancelled'));
    expect(onUpdated).toHaveBeenCalledWith('order-123456', { status: 'cancelled' });
  });

  it('keeps the cancel confirmation open when cancellation fails', async () => {
    const user = userEvent.setup();
    vi.mocked(updateStatus).mockRejectedValueOnce(new Error('Nope'));
    const onUpdated = vi.fn();
    render(
      <OrderCard
        view={makeView('pending')}
        onUpdated={onUpdated}
      />
    );

    await user.click(screen.getByRole('button', { name: /orderActionsFor/ }));
    await user.click(
      await screen.findByRole('menuitem', {
        name: 'Features.dashboard.table.row.actions.cancelled',
      })
    );

    const dialog = await screen.findByRole('dialog');
    await user.click(
      within(dialog).getByRole('button', {
        name: 'Features.dashboard.table.row.actions.cancelled',
      })
    );

    await waitFor(() =>
      expect(toast).toHaveBeenCalledWith(
        expect.objectContaining({
          title: 'Features.dashboard.orders.updateFailed',
          variant: 'destructive',
        })
      )
    );
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(
      within(dialog).getByRole('button', {
        name: 'Features.dashboard.table.row.actions.cancelled',
      })
    ).toBeEnabled();
    expect(onUpdated).not.toHaveBeenCalled();
  });

  it('keeps view details and cancel order inside the action menu', async () => {
    const user = userEvent.setup();
    render(
      <OrderCard
        view={makeView('pending')}
        onUpdated={vi.fn()}
      />
    );

    await user.click(screen.getByRole('button', { name: /orderActionsFor/ }));

    expect(
      await screen.findByRole('menuitem', { name: 'Features.dashboard.table.row.viewDetails' })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('menuitem', { name: 'Features.dashboard.table.row.actions.cancelled' })
    ).toBeInTheDocument();
  });

  it('does not show kitchen actions on a completed order and keeps only view details in the menu', async () => {
    const user = userEvent.setup();
    render(
      <OrderCard
        view={makeView('completed')}
        onUpdated={vi.fn()}
      />
    );

    expect(screen.getByText('Features.dashboard.table.row.status.completed')).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Features.dashboard.table.row.actions.preparing' })
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Features.dashboard.table.row.actions.completed' })
    ).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /orderActionsFor/ }));

    expect(
      await screen.findByRole('menuitem', { name: 'Features.dashboard.table.row.viewDetails' })
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('menuitem', { name: 'Features.dashboard.table.row.actions.cancelled' })
    ).not.toBeInTheDocument();
  });

  it('offers completion as the primary action and cancellation in the menu when the order is ready', async () => {
    const user = userEvent.setup();
    render(
      <OrderCard
        view={makeView('ready')}
        onUpdated={vi.fn()}
      />
    );

    expect(
      screen.getByRole('button', { name: 'Features.dashboard.table.row.actions.completed' })
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /orderActionsFor/ }));
    expect(
      await screen.findByRole('menuitem', {
        name: 'Features.dashboard.table.row.actions.cancelled',
      })
    ).toBeInTheDocument();
  });

  it('hides kitchen actions and cancel for cancelled orders', async () => {
    const user = userEvent.setup();
    render(
      <OrderCard
        view={makeView('cancelled')}
        onUpdated={vi.fn()}
      />
    );

    expect(
      screen.queryByRole('button', { name: 'Features.dashboard.table.row.actions.preparing' })
    ).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /orderActionsFor/ }));
    expect(
      await screen.findByRole('menuitem', { name: 'Features.dashboard.table.row.viewDetails' })
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('menuitem', { name: 'Features.dashboard.table.row.actions.cancelled' })
    ).not.toBeInTheDocument();
  });

  it('keeps grid footer structure consistent with food and delivery breakdown for pickup and delivery', () => {
    render(
      <>
        <OrderCard
          view={makeView('pending', { subtotal: '17.98', deliveryFee: '0.00' })}
          onUpdated={vi.fn()}
        />
        <OrderCard
          view={makeView('pending', {
            orderType: 'delivery',
            subtotal: '20.00',
            deliveryFee: '3.50',
            total: '23.50',
            deliveryAddress: 'Calle 1',
            deliveredBy: { id: 'd1', name: 'Dana Driver' },
          })}
          onUpdated={vi.fn()}
        />
      </>
    );

    const articles = document.querySelectorAll('article[data-layout="grid"]');
    expect(articles).toHaveLength(2);
    expect(articles[0]).toHaveClass('h-full');

    const footers = document.querySelectorAll('[data-slot="order-footer"]');
    expect(footers).toHaveLength(2);
    for (const footer of footers) {
      expect(footer.textContent).toContain('Features.dashboard.table.row.total');
      expect(footer.textContent).toContain('Features.dashboard.table.row.foodTotal');
      expect(footer.textContent).toContain('Features.dashboard.table.row.deliveryFee');
    }
    expect(footers[0].textContent).toContain('$0.00');
    expect(footers[1].textContent).toContain('$3.50');
  });

  it('renders a compact list row with the same next action and details menu', async () => {
    const user = userEvent.setup();
    render(
      <OrderCard
        view={makeView('pending')}
        layout="list"
        onUpdated={vi.fn()}
      />
    );

    expect(document.querySelector('article[data-layout="list"]')).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Features.dashboard.table.row.actions.preparing' })
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /orderActionsFor/ }));
    expect(
      await screen.findByRole('menuitem', { name: 'Features.dashboard.table.row.viewDetails' })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('menuitem', { name: 'Features.dashboard.table.row.actions.cancelled' })
    ).toBeInTheDocument();
  });
});
