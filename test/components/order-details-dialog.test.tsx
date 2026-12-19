import type { DashboardOrderView, OrderStatus } from '@/modules/orders/types';

import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { refreshMock } = vi.hoisted(() => ({ refreshMock: vi.fn() }));

vi.mock('next-intl', () => ({
  useTranslations: (namespace?: string) => (key: string, values?: Record<string, unknown>) => {
    const full = namespace ? `${namespace}.${key}` : key;
    return values ? `${full}:${JSON.stringify(values)}` : full;
  },
  useLocale: () => 'en',
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: refreshMock }),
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
import {
  assignDeliveryDriver,
  updateDeliveryFee,
  updatePaymentStatus,
  updateStatus,
} from '@/modules/orders/actions/actions';
import { OrderDetailsDialog } from '@/modules/orders/components/order-details-dialog';
import { deferred } from '@/test/utils/deferred';

const updateStatusMock = vi.mocked(updateStatus);
const updatePaymentMock = vi.mocked(updatePaymentStatus);
const updateDeliveryFeeMock = vi.mocked(updateDeliveryFee);
const assignDriverMock = vi.mocked(assignDeliveryDriver);
const toastMock = vi.mocked(toast);

const createdAt = new Date('2026-12-16T10:00:00Z');

function makeView(
  status: OrderStatus = 'preparing',
  overrides: Record<string, unknown> = {}
): DashboardOrderView {
  return {
    order: {
      id: 'order-12345678',
      customerId: 'c1',
      takenById: 'u1',
      deliveredById: null,
      subtotal: '20.00',
      deliveryFee: null,
      total: '20.00',
      status,
      orderType: 'delivery',
      source: 'phone',
      paymentMethod: 'cash',
      paymentStatus: 'unpaid',
      contactName: 'Jane Smith',
      contactPhone: '5491133333333',
      deliveryAddress: 'Calle 1',
      notes: 'Ring bell',
      createdAt,
      updatedAt: createdAt,
      takenBy: { id: 'u1', name: 'Bob Brown' },
      deliveredBy: null,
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
      ],
      paymentHistory: [
        {
          id: 'p1',
          orderId: 'order-12345678',
          paymentStatus: 'unpaid',
          createdAt: new Date('2026-12-16T10:05:00Z'),
          changedBy: { id: 'u1', name: 'Bob Brown' },
        },
      ],
      ...overrides,
    },
    items: [{ id: 1, name: 'Classic Burger', quantity: 2, subtotal: '20.00' }],
  } as unknown as DashboardOrderView;
}

describe('OrderDetailsDialog', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    updateStatusMock.mockResolvedValue({ success: true });
    updatePaymentMock.mockResolvedValue({ success: true });
    updateDeliveryFeeMock.mockResolvedValue({
      success: true,
      deliveryFee: '3.50',
      total: '23.50',
    });
    assignDriverMock.mockResolvedValue({ success: true });
  });

  it('derives details from the board view and patches status optimistically', async () => {
    const user = userEvent.setup();
    const onUpdated = vi.fn();
    render(
      <OrderDetailsDialog
        open
        mode="manage"
        view={makeView('pending')}
        drivers={[{ id: 'driver-1', name: 'Dana Driver' }]}
        onUpdated={onUpdated}
      />
    );

    expect(screen.getByText('Jane Smith')).toBeInTheDocument();
    expect(screen.getByText('Calle 1')).toBeInTheDocument();
    expect(screen.getByText(/Classic Burger/)).toBeInTheDocument();
    expect(screen.getByText('Features.dashboard.details.activity')).toBeInTheDocument();

    const nextButton = screen.getByRole('button', {
      name: 'Features.dashboard.table.row.actions.preparing',
    });
    expect(nextButton).toBeEnabled();
    await user.click(nextButton);

    await waitFor(() =>
      expect(updateStatusMock).toHaveBeenCalledWith('order-12345678', 'preparing')
    );
    expect(onUpdated).toHaveBeenCalledWith('order-12345678', { status: 'preparing' });
    expect(refreshMock).toHaveBeenCalled();
  });

  it('shows attention hints early while keeping the next step enabled', () => {
    render(
      <OrderDetailsDialog
        open
        mode="manage"
        view={makeView('pending')}
        drivers={[]}
        onUpdated={vi.fn()}
      />
    );

    expect(screen.getByText('Features.dashboard.details.deliveryFeeHint')).toBeInTheDocument();
    expect(
      screen.queryByText('Features.dashboard.details.deliveryDriverHint')
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Features.dashboard.table.row.actions.preparing' })
    ).toBeEnabled();
  });

  it('blocks the next step with the matching blocker reason', () => {
    render(
      <OrderDetailsDialog
        open
        mode="manage"
        view={makeView('preparing')}
        drivers={[]}
        onUpdated={vi.fn()}
      />
    );

    const readyButton = screen.getByRole('button', {
      name: 'Features.dashboard.table.row.actions.ready',
    });
    expect(readyButton).toBeDisabled();
    expect(readyButton).toHaveAttribute('title', 'Features.dashboard.details.deliveryFeeHint');
  });

  it('toggles payment, saves the fee, and assigns the driver with patches', async () => {
    const user = userEvent.setup();
    const onUpdated = vi.fn();
    render(
      <OrderDetailsDialog
        open
        mode="manage"
        view={makeView('preparing')}
        drivers={[{ id: 'driver-1', name: 'Dana Driver' }]}
        onUpdated={onUpdated}
      />
    );

    await user.click(screen.getByRole('button', { name: 'Features.dashboard.details.markPaid' }));
    await waitFor(() => expect(updatePaymentMock).toHaveBeenCalledWith('order-12345678', 'paid'));
    expect(onUpdated).toHaveBeenCalledWith('order-12345678', { paymentStatus: 'paid' });

    const feeInput = screen.getByLabelText('Features.dashboard.details.deliveryFee');
    await user.type(feeInput, '3.5');
    await user.click(screen.getByRole('button', { name: 'Features.dashboard.details.saveFee' }));
    await waitFor(() =>
      expect(updateDeliveryFeeMock).toHaveBeenCalledWith('order-12345678', '3.5')
    );
    expect(onUpdated).toHaveBeenCalledWith('order-12345678', {
      deliveryFee: '3.50',
      total: '23.50',
    });
    expect(feeInput).toHaveValue('3.50');

    await user.selectOptions(
      screen.getByLabelText('Features.dashboard.details.deliveryDriver'),
      'driver-1'
    );
    await waitFor(() =>
      expect(assignDriverMock).toHaveBeenCalledWith('order-12345678', 'driver-1')
    );
    expect(onUpdated).toHaveBeenCalledWith('order-12345678', {
      deliveredBy: { id: 'driver-1', name: 'Dana Driver' },
    });
  });

  it('toasts status failures without patching or refreshing', async () => {
    const user = userEvent.setup();
    const onUpdated = vi.fn();
    updateStatusMock.mockRejectedValue(new Error('nope'));
    render(
      <OrderDetailsDialog
        open
        mode="manage"
        view={makeView('pending')}
        drivers={[]}
        onUpdated={onUpdated}
      />
    );

    await user.click(
      screen.getByRole('button', { name: 'Features.dashboard.table.row.actions.preparing' })
    );

    await waitFor(() =>
      expect(toastMock).toHaveBeenCalledWith({
        title: 'Features.dashboard.details.errors.updateStatus',
        description: 'nope',
        variant: 'destructive',
      })
    );
    expect(onUpdated).not.toHaveBeenCalled();
    expect(refreshMock).not.toHaveBeenCalled();
  });

  it('keeps the cancel confirmation open when cancelling fails', async () => {
    const user = userEvent.setup();
    updateStatusMock.mockRejectedValueOnce(new Error('nope'));
    render(
      <OrderDetailsDialog
        open
        mode="manage"
        view={makeView('pending')}
        drivers={[]}
        onUpdated={vi.fn()}
      />
    );

    await user.click(
      screen.getByRole('button', { name: 'Features.dashboard.table.row.actions.cancelled' })
    );
    const confirmButtons = screen.getAllByRole('button', {
      name: 'Features.dashboard.table.row.actions.cancelled',
    });
    await user.click(confirmButtons[confirmButtons.length - 1]);

    await waitFor(() =>
      expect(toastMock).toHaveBeenCalledWith(
        expect.objectContaining({ title: 'Features.dashboard.details.errors.updateStatus' })
      )
    );
    expect(screen.getByText('Features.dashboard.orders.cancelConfirmTitle')).toBeInTheDocument();
    expect(confirmButtons[confirmButtons.length - 1]).toBeEnabled();
  });

  it('blocks dismissing the details dialog while a status update is pending', async () => {
    const user = userEvent.setup();
    const onOpenChange = vi.fn();
    const statusRequest = deferred<{ success: boolean }>();
    updateStatusMock.mockImplementationOnce(() => statusRequest.promise);
    render(
      <OrderDetailsDialog
        open
        mode="manage"
        view={makeView('pending')}
        drivers={[]}
        onOpenChange={onOpenChange}
        onUpdated={vi.fn()}
      />
    );

    await user.click(
      screen.getByRole('button', { name: 'Features.dashboard.table.row.actions.preparing' })
    );
    await waitFor(() => expect(updateStatusMock).toHaveBeenCalled());
    fireEvent.keyDown(document, { key: 'Escape', code: 'Escape' });
    expect(onOpenChange).not.toHaveBeenCalled();

    await act(async () => {
      statusRequest.resolve({ success: true });
      await statusRequest.promise;
    });
  });

  it('renders read-only mode without drivers or mutation callbacks', () => {
    const view = makeView('completed', {
      deliveryFee: '3.50',
      total: '23.50',
      deliveredBy: { id: 'driver-1', name: 'Dana Driver' },
      deliveredById: 'driver-1',
    });
    render(
      <OrderDetailsDialog
        open
        mode="readOnly"
        view={view}
        onOpenChange={vi.fn()}
      />
    );

    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText('Dana Driver')).toBeInTheDocument();
    expect(
      screen.queryByLabelText('Features.dashboard.details.deliveryFee')
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Features.dashboard.details.markPaid' })
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Features.dashboard.table.row.actions.cancelled' })
    ).not.toBeInTheDocument();

    const activityEvents = Array.from(dialog.querySelectorAll('ol > li'));
    expect(activityEvents).toHaveLength(2);
    expect(activityEvents[0]).toHaveTextContent('Features.dashboard.table.row.status.pending');
    expect(activityEvents[1]).toHaveTextContent(
      'Features.dashboard.table.row.paymentStatus.unpaid'
    );
    expect(updateStatusMock).not.toHaveBeenCalled();
    expect(updatePaymentMock).not.toHaveBeenCalled();
  });
});
