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
import { chooseOption } from '@/test/utils/select';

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
      deliveryDirections: '',
      deliveryNotes: '',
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
    items: [{ id: 1, name: 'Classic Burger', quantity: 2, unitPrice: '10.00', subtotal: '20.00' }],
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

  it('shows the snapshotted delivery address, how to find it, and kitchen notes distinctly', () => {
    render(
      <OrderDetailsDialog
        open
        mode="manage"
        view={makeView('preparing', {
          deliveryAddress: 'Calle 1',
          deliveryDirections: 'Portón verde, timbre 3',
          deliveryNotes: 'Call on arrival',
          notes: 'No onions',
        })}
        drivers={[]}
        onUpdated={vi.fn()}
      />
    );

    const ledger = screen.getByRole('region', {
      name: 'Features.dashboard.details.items',
    });
    const handoff = screen.getByRole('region', {
      name: 'Features.dashboard.details.deliveryTo',
    });
    expect(within(ledger).getByText('Features.dashboard.details.notes')).toBeInTheDocument();
    expect(within(ledger).getByText('No onions')).toBeInTheDocument();
    expect(
      within(handoff).getByText('Features.dashboard.details.deliveryAddress')
    ).toBeInTheDocument();
    expect(within(handoff).getByText('Calle 1')).toBeInTheDocument();
    expect(
      within(handoff).getByText('Features.dashboard.details.deliveryDirections')
    ).toBeInTheDocument();
    expect(within(handoff).getByText('Portón verde, timbre 3')).toBeInTheDocument();
    expect(
      screen.queryByText('Features.dashboard.details.deliveryInstructions')
    ).not.toBeInTheDocument();
    expect(screen.queryByText('Call on arrival')).not.toBeInTheDocument();
  });

  it('does not show how to find it for a one-off delivery without a snapshot', () => {
    render(
      <OrderDetailsDialog
        open
        mode="readOnly"
        view={makeView('completed', {
          deliveryAddress: 'Otra calle 9',
          deliveryDirections: '',
          deliveryNotes: 'Leave at door',
          notes: '',
        })}
        onUpdated={vi.fn()}
      />
    );

    expect(screen.getByText('Otra calle 9')).toBeInTheDocument();
    expect(
      screen.queryByText('Features.dashboard.details.deliveryDirections')
    ).not.toBeInTheDocument();
    expect(screen.queryByText('Leave at door')).not.toBeInTheDocument();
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

  it('blocks the next step with the matching visible blocker reason', async () => {
    const user = userEvent.setup();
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
    expect(readyButton).not.toHaveAttribute('title');
    expect(readyButton).toHaveAttribute('aria-describedby', 'order-next-blocked-reason');
    expect(document.getElementById('order-next-blocked-reason')).toHaveTextContent(
      'Features.dashboard.details.deliveryFeeBlocker'
    );
    expect(screen.getAllByText('Features.dashboard.details.deliveryFeeBlocker')).toHaveLength(1);

    await user.click(screen.getByRole('button', { name: 'Features.dashboard.details.setFee' }));
    expect(screen.getByLabelText('Features.dashboard.details.deliveryFee')).toHaveFocus();
  });

  it('shows a clickable fee-pending row for a null-fee delivery and focuses the fee input', async () => {
    const user = userEvent.setup();
    render(
      <OrderDetailsDialog
        open
        mode="manage"
        view={makeView('preparing')}
        drivers={[]}
        onUpdated={vi.fn()}
      />
    );

    expect(screen.getByText('Features.dashboard.table.row.totalExclDelivery')).toBeInTheDocument();
    const feePendingButton = screen.getByRole('button', {
      name: 'Features.dashboard.table.row.deliveryFeePending',
    });
    await user.click(feePendingButton);
    expect(screen.getByLabelText('Features.dashboard.details.deliveryFee')).toHaveFocus();
    expect(screen.getByText('Features.dashboard.details.requiredForNextStep')).toBeInTheDocument();
    expect(
      screen.queryByText('Features.dashboard.details.deliveryFeeHint')
    ).not.toBeInTheDocument();
    expect(screen.getAllByText('Features.dashboard.details.deliveryFeeBlocker')).toHaveLength(1);
  });

  it('shows fee pending as plain text in read-only mode without a button', () => {
    render(
      <OrderDetailsDialog
        open
        mode="readOnly"
        view={makeView('completed', { deliveryFee: null, total: '20.00' })}
        onUpdated={vi.fn()}
      />
    );

    expect(screen.getByText('Features.dashboard.table.row.deliveryFeePending')).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Features.dashboard.table.row.deliveryFeePending' })
    ).not.toBeInTheDocument();
  });

  it('focuses the driver select from the driver blocker reason', async () => {
    const user = userEvent.setup();
    render(
      <OrderDetailsDialog
        open
        mode="manage"
        view={makeView('ready', { deliveryFee: '3.50', total: '23.50', deliveredBy: null })}
        drivers={[{ id: 'driver-1', name: 'Dana Driver' }]}
        onUpdated={vi.fn()}
      />
    );

    await user.click(
      screen.getByRole('button', { name: 'Features.dashboard.details.assignDriver' })
    );
    expect(screen.getByLabelText('Features.dashboard.details.deliveryDriver')).toHaveFocus();
    expect(screen.getByText('Features.dashboard.details.requiredToComplete')).toBeInTheDocument();
  });

  it('shows unsaved changes and disables fields while the combined save is pending', async () => {
    const user = userEvent.setup();
    const feeRequest = deferred<{ success: boolean; deliveryFee: string; total: string }>();
    updateDeliveryFeeMock.mockImplementationOnce(() => feeRequest.promise);
    render(
      <OrderDetailsDialog
        open
        mode="manage"
        view={makeView('preparing')}
        drivers={[]}
        onUpdated={vi.fn()}
      />
    );

    const feeInput = screen.getByLabelText('Features.dashboard.details.deliveryFee');
    await user.type(feeInput, '3.5');
    expect(screen.getByText('Features.dashboard.details.unsavedChanges')).toBeInTheDocument();

    await user.click(
      screen.getByRole('button', { name: 'Features.dashboard.details.saveDeliveryDetails' })
    );
    await waitFor(() =>
      expect(
        screen.getByRole('button', { name: 'Features.dashboard.details.savingDeliveryDetails' })
      ).toBeDisabled()
    );
    expect(feeInput).toBeDisabled();
    expect(screen.getByLabelText('Features.dashboard.details.deliveryDriver')).toBeDisabled();
    expect(screen.getByText('Features.dashboard.details.unsavedChanges')).toBeInTheDocument();

    await act(async () => {
      feeRequest.resolve({ success: true, deliveryFee: '3.50', total: '23.50' });
      await feeRequest.promise;
    });
    expect(feeInput).toHaveValue('3.50');
  });

  it('shows the driver attention hint after the fee is set, without disabling the next step', () => {
    render(
      <OrderDetailsDialog
        open
        mode="manage"
        view={makeView('preparing', { deliveryFee: '0.00', total: '20.00' })}
        drivers={[{ id: 'driver-1', name: 'Dana Driver' }]}
        onUpdated={vi.fn()}
      />
    );

    expect(screen.getByText('$0.00')).toBeInTheDocument();
    expect(
      screen.queryByText('Features.dashboard.table.row.deliveryFeePending')
    ).not.toBeInTheDocument();
    expect(
      screen.queryByText('Features.dashboard.details.deliveryFeeHint')
    ).not.toBeInTheDocument();
    expect(screen.getByText('Features.dashboard.details.deliveryDriverHint')).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Features.dashboard.table.row.actions.ready' })
    ).toBeEnabled();
  });

  it('toggles payment, saves the fee, and assigns the driver with explicit saves', async () => {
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

    await user.click(
      screen.getByRole('button', {
        name: 'Features.dashboard.details.recordPaymentWithMethod:{"method":"Features.dashboard.table.row.paymentMethod.cash"}',
      })
    );
    expect(updatePaymentMock).not.toHaveBeenCalled();
    expect(
      await screen.findByText(
        'Features.dashboard.details.paymentConfirmTitle:{"total":"$20.00","method":"Features.dashboard.table.row.paymentMethod.cash"}'
      )
    ).toBeInTheDocument();
    await user.click(
      screen.getByRole('button', { name: 'Features.dashboard.details.paymentConfirmAction' })
    );
    await waitFor(() =>
      expect(updatePaymentMock).toHaveBeenCalledWith('order-12345678', 'paid', 'cash')
    );
    expect(onUpdated).toHaveBeenCalledWith('order-12345678', {
      paymentStatus: 'paid',
      paymentMethod: 'cash',
    });

    const feeInput = screen.getByLabelText('Features.dashboard.details.deliveryFee');
    const saveDelivery = screen.getByRole('button', {
      name: 'Features.dashboard.details.saveDeliveryDetails',
    });
    expect(saveDelivery).toBeDisabled();
    await user.type(feeInput, '3.5');
    await chooseOption(
      user,
      screen.getByLabelText('Features.dashboard.details.deliveryDriver'),
      'Dana Driver'
    );
    expect(updateDeliveryFeeMock).not.toHaveBeenCalled();
    expect(assignDriverMock).not.toHaveBeenCalled();
    expect(saveDelivery).toBeEnabled();
    await user.click(saveDelivery);
    await waitFor(() =>
      expect(updateDeliveryFeeMock).toHaveBeenCalledWith('order-12345678', '3.5')
    );
    expect(onUpdated).toHaveBeenCalledWith('order-12345678', {
      deliveryFee: '3.50',
      total: '23.50',
    });
    expect(feeInput).toHaveValue('3.50');
    expect(saveDelivery).toBeDisabled();
    expect(await screen.findByText('Features.dashboard.details.saved')).toBeInTheDocument();
    await waitFor(() =>
      expect(assignDriverMock).toHaveBeenCalledWith('order-12345678', 'driver-1')
    );
    expect(onUpdated).toHaveBeenCalledWith('order-12345678', {
      deliveredBy: { id: 'driver-1', name: 'Dana Driver' },
    });
  });

  it('shows inline fee errors, disables unchanged saves, and confirms fee removal', async () => {
    const user = userEvent.setup();
    updateDeliveryFeeMock.mockResolvedValueOnce({
      success: true,
      deliveryFee: null,
      total: '20.00',
    });
    render(
      <OrderDetailsDialog
        open
        mode="manage"
        view={makeView('preparing', { deliveryFee: '3.50', total: '23.50' })}
        drivers={[]}
        onUpdated={vi.fn()}
      />
    );

    const feeInput = screen.getByLabelText('Features.dashboard.details.deliveryFee');
    const saveDelivery = screen.getByRole('button', {
      name: 'Features.dashboard.details.saveDeliveryDetails',
    });
    expect(saveDelivery).toBeDisabled();

    await user.clear(feeInput);
    await user.type(feeInput, 'abc');
    expect(await screen.findByText('Features.dashboard.details.deliveryFeeInvalid')).toBeVisible();
    expect(feeInput).toHaveAttribute('aria-invalid', 'true');
    expect(feeInput).toHaveAttribute('aria-describedby', 'detail-delivery-fee-error');
    expect(saveDelivery).toBeDisabled();

    await user.clear(feeInput);
    expect(saveDelivery).toBeEnabled();
    await user.click(saveDelivery);
    expect(
      await screen.findByText('Features.dashboard.details.removeFeeTitle')
    ).toBeInTheDocument();
    expect(updateDeliveryFeeMock).not.toHaveBeenCalled();

    await user.click(
      screen.getByRole('button', { name: 'Features.dashboard.details.removeFeeConfirm' })
    );
    await waitFor(() => expect(updateDeliveryFeeMock).toHaveBeenCalledWith('order-12345678', null));
    await waitFor(() => expect(feeInput).toHaveValue(''));
    expect(saveDelivery).toBeDisabled();
  });

  it('saves fee before driver and retries only the driver after a driver failure', async () => {
    const user = userEvent.setup();
    const onUpdated = vi.fn();
    assignDriverMock.mockRejectedValueOnce(new Error('nope'));
    render(
      <OrderDetailsDialog
        open
        mode="manage"
        view={makeView('preparing')}
        drivers={[{ id: 'driver-1', name: 'Dana Driver' }]}
        onUpdated={onUpdated}
      />
    );

    const feeInput = screen.getByLabelText('Features.dashboard.details.deliveryFee');
    const driverSelect = screen.getByLabelText('Features.dashboard.details.deliveryDriver');
    const saveDelivery = screen.getByRole('button', {
      name: 'Features.dashboard.details.saveDeliveryDetails',
    });
    await user.type(feeInput, '3.5');
    await chooseOption(user, driverSelect, 'Dana Driver');
    await user.click(saveDelivery);

    await waitFor(() =>
      expect(assignDriverMock).toHaveBeenCalledWith('order-12345678', 'driver-1')
    );
    expect(updateDeliveryFeeMock).toHaveBeenCalledTimes(1);
    expect(vi.mocked(updateDeliveryFeeMock).mock.invocationCallOrder[0]).toBeLessThan(
      assignDriverMock.mock.invocationCallOrder[0]
    );
    expect(onUpdated).toHaveBeenCalledWith('order-12345678', {
      deliveryFee: '3.50',
      total: '23.50',
    });
    await waitFor(() => expect(feeInput).toHaveValue('3.50'));
    expect(driverSelect).toHaveTextContent('Dana Driver');
    expect(saveDelivery).toBeEnabled();
    expect(screen.queryByText('Features.dashboard.details.saved')).not.toBeInTheDocument();

    await user.click(saveDelivery);

    await waitFor(() => expect(assignDriverMock).toHaveBeenCalledTimes(2));
    expect(updateDeliveryFeeMock).toHaveBeenCalledTimes(1);
    expect(await screen.findByText('Features.dashboard.details.saved')).toBeInTheDocument();
    expect(saveDelivery).toBeDisabled();
  });

  it('does not attempt the driver save when the fee save fails', async () => {
    const user = userEvent.setup();
    updateDeliveryFeeMock.mockRejectedValueOnce(new Error('nope'));
    render(
      <OrderDetailsDialog
        open
        mode="manage"
        view={makeView('preparing')}
        drivers={[{ id: 'driver-1', name: 'Dana Driver' }]}
        onUpdated={vi.fn()}
      />
    );

    const feeInput = screen.getByLabelText('Features.dashboard.details.deliveryFee');
    const driverSelect = screen.getByLabelText('Features.dashboard.details.deliveryDriver');
    const saveDelivery = screen.getByRole('button', {
      name: 'Features.dashboard.details.saveDeliveryDetails',
    });
    await user.type(feeInput, '3.5');
    await chooseOption(user, driverSelect, 'Dana Driver');
    await user.click(saveDelivery);

    await waitFor(() => expect(updateDeliveryFeeMock).toHaveBeenCalledTimes(1));
    expect(assignDriverMock).not.toHaveBeenCalled();
    expect(feeInput).toHaveValue('3.5');
    expect(driverSelect).toHaveTextContent('Dana Driver');
    expect(saveDelivery).toBeEnabled();
  });

  it('confirms fee removal before saving a dirty driver in the same action', async () => {
    const user = userEvent.setup();
    updateDeliveryFeeMock.mockResolvedValueOnce({
      success: true,
      deliveryFee: null,
      total: '20.00',
    });
    render(
      <OrderDetailsDialog
        open
        mode="manage"
        view={makeView('preparing', { deliveryFee: '3.50', total: '23.50' })}
        drivers={[{ id: 'driver-1', name: 'Dana Driver' }]}
        onUpdated={vi.fn()}
      />
    );

    const feeInput = screen.getByLabelText('Features.dashboard.details.deliveryFee');
    const driverSelect = screen.getByLabelText('Features.dashboard.details.deliveryDriver');
    await user.clear(feeInput);
    await chooseOption(user, driverSelect, 'Dana Driver');
    await user.click(
      screen.getByRole('button', { name: 'Features.dashboard.details.saveDeliveryDetails' })
    );

    expect(
      await screen.findByText('Features.dashboard.details.removeFeeTitle')
    ).toBeInTheDocument();
    expect(updateDeliveryFeeMock).not.toHaveBeenCalled();
    expect(assignDriverMock).not.toHaveBeenCalled();

    await user.click(
      screen.getByRole('button', { name: 'Features.dashboard.details.removeFeeConfirm' })
    );
    await waitFor(() => expect(updateDeliveryFeeMock).toHaveBeenCalledWith('order-12345678', null));
    await waitFor(() =>
      expect(assignDriverMock).toHaveBeenCalledWith('order-12345678', 'driver-1')
    );
  });

  it('focuses the title instead of a mutating action or input on open', async () => {
    render(
      <OrderDetailsDialog
        open
        mode="manage"
        view={makeView('pending')}
        drivers={[]}
        onUpdated={vi.fn()}
      />
    );

    const title = document.getElementById('order-details-title');
    expect(title).not.toBeNull();
    await waitFor(() => expect(title).toHaveFocus());
    expect(
      screen.getByRole('button', {
        name: 'Features.dashboard.details.recordPaymentWithMethod:{"method":"Features.dashboard.table.row.paymentMethod.cash"}',
      })
    ).not.toHaveFocus();
  });

  it('focuses the fee or driver control when opened from a blocked card action', async () => {
    const { unmount } = render(
      <OrderDetailsDialog
        open
        mode="manage"
        view={makeView('pending', { deliveryFee: null })}
        drivers={[]}
        initialFocus="fee"
        onUpdated={vi.fn()}
      />
    );
    await waitFor(() =>
      expect(screen.getByLabelText('Features.dashboard.details.deliveryFee')).toHaveFocus()
    );
    unmount();

    render(
      <OrderDetailsDialog
        open
        mode="manage"
        view={makeView('ready', {
          deliveryFee: '3.50',
          total: '23.50',
          deliveredBy: null,
        })}
        drivers={[{ id: 'driver-1', name: 'Dana Driver' }]}
        initialFocus="driver"
        onUpdated={vi.fn()}
      />
    );
    await waitFor(() =>
      expect(screen.getByLabelText('Features.dashboard.details.deliveryDriver')).toHaveFocus()
    );
  });

  it('shows header age, quiet source/type meta, merged details, and one receipt surface', () => {
    render(
      <OrderDetailsDialog
        open
        mode="manage"
        view={makeView('preparing')}
        drivers={[]}
        ageLabel="2 h"
        onUpdated={vi.fn()}
      />
    );

    expect(
      screen.getByLabelText('Features.dashboard.orders.elapsedAge:{"age":"2 h"}')
    ).toHaveTextContent('2 h');
    expect(screen.getByText('Features.dashboard.table.row.source.phone')).toBeInTheDocument();
    expect(screen.getByText('Features.dashboard.table.row.type.delivery')).toBeInTheDocument();
    expect(
      screen.getByRole('region', { name: 'Features.dashboard.details.deliveryTo' })
    ).toBeInTheDocument();
    expect(document.querySelectorAll('[data-slot="order-money"]')).toHaveLength(1);
    expect(
      screen.getByText('Features.dashboard.details.unitsCount:{"count":2}')
    ).toBeInTheDocument();

    const activityList = screen.getByRole('list', {
      name: 'Features.dashboard.details.activity',
    });
    expect(activityList).toBeInTheDocument();
    const handoff = screen.getByRole('region', {
      name: 'Features.dashboard.details.deliveryTo',
    });
    expect(within(handoff).queryByRole('list')).not.toBeInTheDocument();

    const stepper = screen.getByRole('list', {
      name: 'Features.dashboard.details.progressLabel',
    });
    const steps = within(stepper).getAllByRole('listitem');
    expect(steps).toHaveLength(4);
    expect(steps[1]).toHaveAttribute('aria-current', 'step');
    expect(steps[1]).toHaveTextContent('Features.dashboard.table.row.status.preparing');
    expect(steps[0].querySelector('[data-slot="order-stepper-node"]')).toHaveClass(
      'bg-foreground/60'
    );
    expect(steps[1].querySelector('[data-slot="order-stepper-node"]')).toHaveClass(
      'bg-info',
      'ring-card'
    );
    expect(steps[1].querySelector('span[aria-hidden="true"]')).toHaveClass('bg-info/20');
    expect(steps[2].querySelector('[data-slot="order-stepper-node"]')).toHaveClass(
      'border-stone/60',
      'bg-card'
    );
    expect(steps[3].querySelector('[data-slot="order-stepper-node"]')).toHaveClass(
      'border-stone/60',
      'bg-card'
    );
    const progress = document.querySelector<HTMLElement>('[data-slot="order-stepper-progress"]');
    expect(parseFloat(progress?.style.width ?? '0')).toBeCloseTo(33.33, 1);
  });

  it('stops the stepper at the cancelled slot instead of implying later steps', () => {
    const cancelledAt = new Date('2026-12-16T11:00:00Z');
    const preparingAt = new Date('2026-12-16T10:30:00Z');
    render(
      <OrderDetailsDialog
        open
        mode="readOnly"
        view={makeView('cancelled', {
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
              status: 'preparing',
              changedById: 'u1',
              createdAt: preparingAt,
              updatedAt: preparingAt,
              changedBy: { id: 'u1', name: 'Bob Brown' },
            },
            {
              id: 'h3',
              orderId: 'order-12345678',
              status: 'cancelled',
              changedById: 'u1',
              createdAt: cancelledAt,
              updatedAt: cancelledAt,
              changedBy: { id: 'u1', name: 'Bob Brown' },
            },
          ],
        })}
        onUpdated={vi.fn()}
      />
    );

    const stepper = screen.getByRole('list', {
      name: 'Features.dashboard.details.progressLabel',
    });
    const steps = within(stepper).getAllByRole('listitem');
    expect(steps).toHaveLength(2);
    expect(steps[1]).toHaveAttribute('aria-current', 'step');
    expect(steps[1]).toHaveTextContent('Features.dashboard.table.row.status.cancelled');
    expect(steps[1].querySelector('[data-slot="order-stepper-node"]')).toHaveClass(
      'bg-destructive'
    );
    expect(steps[1].querySelector('span[aria-hidden="true"]')).toHaveClass('bg-destructive/20');
    const progress = document.querySelector<HTMLElement>('[data-slot="order-stepper-progress"]');
    expect(progress).toHaveClass('bg-destructive/55');
    expect(progress?.style.width).toBe('100%');
    expect(
      within(stepper).queryByText('Features.dashboard.table.row.status.ready')
    ).not.toBeInTheDocument();
    expect(
      within(stepper).queryByText('Features.dashboard.table.row.status.completed')
    ).not.toBeInTheDocument();
  });

  it('omits the rail for a single cancelled slot', () => {
    render(
      <OrderDetailsDialog
        open
        mode="readOnly"
        view={makeView('cancelled', {
          statusHistory: [
            {
              id: 'h1',
              orderId: 'order-12345678',
              status: 'cancelled',
              changedById: 'u1',
              createdAt,
              updatedAt: createdAt,
              changedBy: { id: 'u1', name: 'Bob Brown' },
            },
          ],
        })}
        onUpdated={vi.fn()}
      />
    );

    const stepper = screen.getByRole('list', {
      name: 'Features.dashboard.details.progressLabel',
    });
    const steps = within(stepper).getAllByRole('listitem');
    expect(steps).toHaveLength(1);
    expect(steps[0]).toHaveAttribute('aria-current', 'step');
    expect(steps[0].querySelector('[data-slot="order-stepper-node"]')).toHaveClass(
      'bg-destructive'
    );
    expect(document.querySelector('[data-slot="order-stepper-track"]')).not.toBeInTheDocument();
  });

  it('renders the phone as a tel link and suppresses pickup/cancelled delivery fees', () => {
    const { rerender } = render(
      <OrderDetailsDialog
        open
        mode="manage"
        view={makeView('pending', {
          orderType: 'pickup',
          deliveryFee: '0.00',
          total: '20.00',
        })}
        drivers={[]}
        onUpdated={vi.fn()}
      />
    );

    const phoneLink = screen.getByRole('link', { name: '+54 9 11 3333-3333' });
    expect(phoneLink).toHaveAttribute('href', 'tel:5491133333333');
    expect(phoneLink).not.toHaveClass('min-h-11');
    expect(screen.queryByText('Features.dashboard.table.row.deliveryFee')).not.toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Features.dashboard.details.moreActions' })
    ).toBeInTheDocument();

    rerender(
      <OrderDetailsDialog
        open
        mode="readOnly"
        view={makeView('cancelled', {
          orderType: 'delivery',
          deliveryFee: null,
          total: '20.00',
        })}
        onUpdated={vi.fn()}
      />
    );
    expect(
      screen.queryByText('Features.dashboard.table.row.deliveryFeePending')
    ).not.toBeInTheDocument();
    const dialog = screen.getByRole('dialog');
    expect(dialog.textContent).toContain('Features.dashboard.table.row.deliveryFee');
    expect(dialog.textContent).toContain('—');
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
      screen.getByRole('button', { name: 'Features.dashboard.details.moreActions' })
    );
    await user.click(
      await screen.findByRole('menuitem', {
        name: 'Features.dashboard.table.row.actions.cancelled',
      })
    );
    await waitFor(() => expect(screen.queryByRole('menu')).not.toBeInTheDocument());
    await screen.findByText('Features.dashboard.orders.cancelConfirmTitle');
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

  it('moves an order back from the visible footer action when a previous status exists', async () => {
    const user = userEvent.setup();
    const onUpdated = vi.fn();
    render(
      <OrderDetailsDialog
        open
        mode="manage"
        view={makeView('preparing')}
        drivers={[]}
        onUpdated={onUpdated}
      />
    );

    await user.click(screen.getByRole('button', { name: 'Features.dashboard.orders.moveBack' }));
    await waitFor(() => expect(updateStatusMock).toHaveBeenCalledWith('order-12345678', 'pending'));
    expect(onUpdated).toHaveBeenCalledWith('order-12345678', { status: 'pending' });
  });

  it('omits Move back for pending orders', async () => {
    const user = userEvent.setup();
    render(
      <OrderDetailsDialog
        open
        mode="manage"
        view={makeView('pending')}
        drivers={[]}
        onUpdated={vi.fn()}
      />
    );

    expect(
      screen.queryByRole('button', { name: 'Features.dashboard.orders.moveBack' })
    ).not.toBeInTheDocument();
    await user.click(
      screen.getByRole('button', { name: 'Features.dashboard.details.moreActions' })
    );
    expect(
      await screen.findByRole('menuitem', {
        name: 'Features.dashboard.table.row.actions.cancelled',
      })
    ).toBeInTheDocument();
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
      screen.queryByRole('button', {
        name: /Features\.dashboard\.details\.recordPaymentWithMethod/,
      })
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Features.dashboard.details.markUnpaid' })
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Features.dashboard.table.row.actions.cancelled' })
    ).not.toBeInTheDocument();

    const activityList = within(dialog).getByRole('list', {
      name: 'Features.dashboard.details.activity',
    });
    const activityEvents = within(activityList).getAllByRole('listitem');
    expect(activityEvents).toHaveLength(2);
    expect(activityEvents[0]).toHaveTextContent(
      'Features.dashboard.table.row.paymentStatus.unpaid'
    );
    expect(activityEvents[0]).toHaveTextContent('Bob Brown');
    expect(activityEvents[1]).toHaveTextContent('Features.dashboard.table.row.status.pending');
    expect(updateStatusMock).not.toHaveBeenCalled();
    expect(updatePaymentMock).not.toHaveBeenCalled();
  });

  it('shows a stale age badge beside active order statuses only', () => {
    const { rerender } = render(
      <OrderDetailsDialog
        open
        mode="manage"
        view={makeView('preparing')}
        drivers={[]}
        ageLabel="3 h"
        ageStale
        onUpdated={vi.fn()}
      />
    );

    expect(
      screen.getByText('Features.dashboard.orders.waitingOverdue:{"age":"3 h"}')
    ).toBeInTheDocument();

    rerender(
      <OrderDetailsDialog
        open
        mode="readOnly"
        view={makeView('completed')}
        ageLabel="5 h"
        ageStale
        onUpdated={vi.fn()}
      />
    );
    expect(
      screen.queryByText('Features.dashboard.orders.waitingOverdue:{"age":"5 h"}')
    ).not.toBeInTheDocument();
  });

  it('guards dirty fee dismissal with Save & close and Discard', async () => {
    const user = userEvent.setup();
    const onOpenChange = vi.fn();
    render(
      <OrderDetailsDialog
        open
        mode="manage"
        view={makeView('preparing')}
        drivers={[]}
        onOpenChange={onOpenChange}
        onUpdated={vi.fn()}
      />
    );

    const feeInput = screen.getByLabelText('Features.dashboard.details.deliveryFee');
    await user.type(feeInput, '3.5');
    fireEvent.keyDown(document, { key: 'Escape', code: 'Escape' });
    expect(onOpenChange).not.toHaveBeenCalled();
    expect(
      await screen.findByText('Features.dashboard.details.dirtyDismissTitle')
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Features.dashboard.details.discard' }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(updateDeliveryFeeMock).not.toHaveBeenCalled();
  });

  it('saves dirty delivery details before closing from the guard', async () => {
    const user = userEvent.setup();
    const onOpenChange = vi.fn();
    render(
      <OrderDetailsDialog
        open
        mode="manage"
        view={makeView('preparing')}
        drivers={[]}
        onOpenChange={onOpenChange}
        onUpdated={vi.fn()}
      />
    );

    await user.type(screen.getByLabelText('Features.dashboard.details.deliveryFee'), '3.5');
    fireEvent.keyDown(document, { key: 'Escape', code: 'Escape' });
    await user.click(
      screen.getByRole('button', { name: 'Features.dashboard.details.saveAndClose' })
    );

    await waitFor(() =>
      expect(updateDeliveryFeeMock).toHaveBeenCalledWith('order-12345678', '3.5')
    );
    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
  });

  it('guards dirty driver dismissal independently of the fee field', async () => {
    const user = userEvent.setup();
    const onOpenChange = vi.fn();
    render(
      <OrderDetailsDialog
        open
        mode="manage"
        view={makeView('ready', {
          deliveryFee: '3.50',
          total: '23.50',
          deliveredBy: null,
        })}
        drivers={[{ id: 'driver-1', name: 'Dana Driver' }]}
        onOpenChange={onOpenChange}
        onUpdated={vi.fn()}
      />
    );

    await chooseOption(
      user,
      screen.getByLabelText('Features.dashboard.details.deliveryDriver'),
      'Dana Driver'
    );
    fireEvent.keyDown(document, { key: 'Escape', code: 'Escape' });
    expect(
      await screen.findByText('Features.dashboard.details.dirtyDismissTitle')
    ).toBeInTheDocument();
    expect(onOpenChange).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: 'Features.dashboard.details.discard' }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(assignDriverMock).not.toHaveBeenCalled();
  });

  it('reverts dirty delivery fields back to their saved values', async () => {
    const user = userEvent.setup();
    render(
      <OrderDetailsDialog
        open
        mode="manage"
        view={makeView('preparing', { deliveryFee: '3.50', total: '23.50' })}
        drivers={[]}
        onUpdated={vi.fn()}
      />
    );

    const feeInput = screen.getByLabelText('Features.dashboard.details.deliveryFee');
    await user.type(feeInput, '9');
    expect(feeInput).toHaveValue('3.509');
    await user.click(screen.getByRole('button', { name: 'Features.dashboard.details.revert' }));
    expect(feeInput).toHaveValue('3.50');
    expect(screen.queryByText('Features.dashboard.details.unsavedChanges')).not.toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Features.dashboard.details.saveDeliveryDetails' })
    ).toBeDisabled();
  });

  it('confirms payment, shows the success chip and announcement, and undoes from the toast', async () => {
    const user = userEvent.setup();
    render(
      <OrderDetailsDialog
        open
        mode="manage"
        view={makeView('preparing')}
        drivers={[]}
        onUpdated={vi.fn()}
      />
    );

    await user.click(
      screen.getByRole('button', {
        name: 'Features.dashboard.details.recordPaymentWithMethod:{"method":"Features.dashboard.table.row.paymentMethod.cash"}',
      })
    );
    expect(updatePaymentMock).not.toHaveBeenCalled();
    expect(
      await screen.findByText(
        'Features.dashboard.details.paymentConfirmTitle:{"total":"$20.00","method":"Features.dashboard.table.row.paymentMethod.cash"}'
      )
    ).toBeInTheDocument();
    await user.click(
      screen.getByRole('button', { name: 'Features.dashboard.details.paymentConfirmAction' })
    );

    await waitFor(() =>
      expect(updatePaymentMock).toHaveBeenCalledWith('order-12345678', 'paid', 'cash')
    );
    expect(
      screen.getByText(
        'Features.dashboard.details.paidByJustNow:{"method":"Features.dashboard.table.row.paymentMethod.cash"}'
      )
    ).toBeInTheDocument();
    expect(document.querySelector('[aria-live="polite"]')).toHaveTextContent(
      'Features.dashboard.details.paymentRecordedAnnouncement:{"total":"$20.00","method":"Features.dashboard.table.row.paymentMethod.cash"}'
    );
    const successCall = toastMock.mock.calls.find(
      ([arg]) => typeof arg.title === 'string' && arg.title.includes('paymentRecordedAnnouncement')
    )?.[0];
    const undoClick = (successCall?.action?.props as { onClick?: () => void } | undefined)?.onClick;
    expect(undoClick).toBeTypeOf('function');

    await act(async () => {
      undoClick?.();
      await Promise.resolve();
    });
    await waitFor(() =>
      expect(updatePaymentMock).toHaveBeenCalledWith('order-12345678', 'unpaid', null)
    );
    expect(
      screen.queryByText(/Features\.dashboard\.details\.paidByJustNow/)
    ).not.toBeInTheDocument();
    expect(document.querySelector('[aria-live="polite"]')).toHaveTextContent(
      'Features.dashboard.details.paymentUndoneAnnouncement'
    );
    expect(toastMock).toHaveBeenCalledWith({
      title: 'Features.dashboard.details.paymentUndoneAnnouncement',
    });
  });

  it('marks a paid order unpaid from the More menu', async () => {
    const user = userEvent.setup();
    render(
      <OrderDetailsDialog
        open
        mode="manage"
        view={makeView('preparing', { paymentStatus: 'paid', paymentMethod: 'transfer' })}
        drivers={[]}
        onUpdated={vi.fn()}
      />
    );

    expect(
      screen.queryByRole('button', {
        name: /Features\.dashboard\.details\.recordPaymentWithMethod/,
      })
    ).not.toBeInTheDocument();
    await user.click(
      screen.getByRole('button', { name: 'Features.dashboard.details.moreActions' })
    );
    await user.click(
      await screen.findByRole('menuitem', {
        name: 'Features.dashboard.details.markUnpaid',
      })
    );
    await waitFor(() =>
      expect(updatePaymentMock).toHaveBeenCalledWith('order-12345678', 'unpaid', null)
    );
    expect(toastMock).toHaveBeenCalledWith({
      title: 'Features.dashboard.details.paymentUndoneAnnouncement',
    });
  });

  it('announces status success with an Undo toast that confirms the reversal', async () => {
    const user = userEvent.setup();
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
      screen.getByRole('button', { name: 'Features.dashboard.table.row.actions.preparing' })
    );
    await waitFor(() =>
      expect(updateStatusMock).toHaveBeenCalledWith('order-12345678', 'preparing')
    );
    expect(document.querySelector('[aria-live="polite"]')).toHaveTextContent(
      'Features.dashboard.orders.statusUpdated:{"name":"Jane Smith","status":"Features.dashboard.table.row.status.preparing"}'
    );
    const successCall = toastMock.mock.calls.find(
      ([arg]) => typeof arg.title === 'string' && arg.title.includes('statusUpdated')
    )?.[0];
    const undoClick = (successCall?.action?.props as { onClick?: () => void } | undefined)?.onClick;
    expect(undoClick).toBeTypeOf('function');

    await act(async () => {
      undoClick?.();
      await Promise.resolve();
    });
    await waitFor(() => expect(updateStatusMock).toHaveBeenCalledWith('order-12345678', 'pending'));
    expect(document.querySelector('[aria-live="polite"]')).toHaveTextContent(
      'Features.dashboard.orders.statusUpdated:{"name":"Jane Smith","status":"Features.dashboard.table.row.status.pending"}'
    );
    expect(toastMock).toHaveBeenCalledWith({
      title:
        'Features.dashboard.orders.statusUpdated:{"name":"Jane Smith","status":"Features.dashboard.table.row.status.pending"}',
    });
  });

  it('shows unit price, newest-first activity with day groups, and an empty activity state', () => {
    const { rerender } = render(
      <OrderDetailsDialog
        open
        mode="manage"
        view={makeView('preparing')}
        drivers={[]}
        onUpdated={vi.fn()}
      />
    );

    expect(screen.getByText('$10.00')).toBeInTheDocument();
    expect(screen.getByText(/Features\.dashboard\.details\.each/)).toBeInTheDocument();

    rerender(
      <OrderDetailsDialog
        open
        mode="readOnly"
        view={makeView('completed', {
          statusHistory: [
            {
              id: 'h1',
              orderId: 'order-12345678',
              status: 'pending',
              changedById: 'u1',
              createdAt: new Date('2026-12-15T10:00:00Z'),
              updatedAt: new Date('2026-12-15T10:00:00Z'),
              changedBy: { id: 'u1', name: 'Bob Brown' },
            },
            {
              id: 'h2',
              orderId: 'order-12345678',
              status: 'completed',
              changedById: 'u1',
              createdAt: new Date('2026-12-16T10:00:00Z'),
              updatedAt: new Date('2026-12-16T10:00:00Z'),
              changedBy: { id: 'u1', name: 'Bob Brown' },
            },
          ],
          paymentHistory: [],
        })}
        onUpdated={vi.fn()}
      />
    );
    expect(
      screen.getAllByRole('list', { name: 'Features.dashboard.details.activity' })
    ).toHaveLength(2);
    const dayHeadings = screen.getAllByRole('heading', { level: 4 });
    expect(dayHeadings).toHaveLength(2);
    expect(dayHeadings[0].querySelector('time')).toHaveAttribute('datetime', '2026-12-16');
    expect(dayHeadings[1].querySelector('time')).toHaveAttribute('datetime', '2026-12-15');
    for (const heading of dayHeadings) {
      expect(heading).not.toHaveClass('uppercase');
      expect(heading.querySelector('span')).toHaveClass('uppercase');
      expect(heading.querySelector('time')).toHaveAttribute('datetime');
    }
    expect(
      screen.getByText('Features.dashboard.details.activityCount:{"count":2}')
    ).toBeInTheDocument();

    rerender(
      <OrderDetailsDialog
        open
        mode="readOnly"
        view={makeView('completed', { statusHistory: [], paymentHistory: [] })}
        onUpdated={vi.fn()}
      />
    );
    expect(screen.getByText('Features.dashboard.details.activityEmpty')).toBeInTheDocument();
    expect(
      screen.queryByText(/Features\.dashboard\.details\.activityCount/)
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('list', { name: 'Features.dashboard.details.activity' })
    ).not.toBeInTheDocument();
  });

  it('shows a singular activity count and skips the rail for a single-event day', () => {
    render(
      <OrderDetailsDialog
        open
        mode="readOnly"
        view={makeView('completed', {
          statusHistory: [
            {
              id: 'h1',
              orderId: 'order-12345678',
              status: 'pending',
              changedById: 'u1',
              createdAt: new Date('2026-12-16T10:00:00Z'),
              updatedAt: new Date('2026-12-16T10:00:00Z'),
              changedBy: { id: 'u1', name: 'Bob Brown' },
            },
          ],
          paymentHistory: [],
        })}
        onUpdated={vi.fn()}
      />
    );

    expect(
      screen.getByText('Features.dashboard.details.activityCount:{"count":1}')
    ).toBeInTheDocument();
    const list = screen.getByRole('list', { name: 'Features.dashboard.details.activity' });
    const items = within(list).getAllByRole('listitem');
    expect(items).toHaveLength(1);
    expect(items[0].querySelector('.w-px')).toBeNull();
    const decorative = [...items[0].querySelectorAll('span[aria-hidden="true"]')];
    expect(decorative.some((span) => span.className.includes('bg-pending/20'))).toBe(true);
  });

  it('draws a per-day rail and only halos the newest event', () => {
    render(
      <OrderDetailsDialog
        open
        mode="readOnly"
        view={makeView('completed', {
          statusHistory: [
            {
              id: 'h1',
              orderId: 'order-12345678',
              status: 'pending',
              changedById: 'u1',
              createdAt: new Date('2026-12-16T10:00:00Z'),
              updatedAt: new Date('2026-12-16T10:00:00Z'),
              changedBy: { id: 'u1', name: 'Bob Brown' },
            },
            {
              id: 'h2',
              orderId: 'order-12345678',
              status: 'preparing',
              changedById: 'u1',
              createdAt: new Date('2026-12-16T10:10:00Z'),
              updatedAt: new Date('2026-12-16T10:10:00Z'),
              changedBy: { id: 'u1', name: 'Bob Brown' },
            },
          ],
          paymentHistory: [],
        })}
        onUpdated={vi.fn()}
      />
    );

    expect(
      screen.getByText('Features.dashboard.details.activityCount:{"count":2}')
    ).toBeInTheDocument();
    const list = screen.getByRole('list', { name: 'Features.dashboard.details.activity' });
    const items = within(list).getAllByRole('listitem');
    expect(items).toHaveLength(2);
    expect(items[0]).toHaveTextContent('Features.dashboard.table.row.status.preparing');
    expect(items[1]).toHaveTextContent('Features.dashboard.table.row.status.pending');

    expect(items[0].querySelector('.w-px')).not.toBeNull();
    expect(items[1].querySelector('.w-px')).not.toBeNull();

    const newestDecorative = [...items[0].querySelectorAll('span[aria-hidden="true"]')];
    const olderDecorative = [...items[1].querySelectorAll('span[aria-hidden="true"]')];
    expect(newestDecorative.some((span) => span.className.includes('bg-info/20'))).toBe(true);
    expect(olderDecorative.some((span) => span.className.includes('/20'))).toBe(false);
  });

  it('shows the compact stepper summary and description', () => {
    render(
      <OrderDetailsDialog
        open
        mode="manage"
        view={makeView('preparing')}
        drivers={[]}
        onUpdated={vi.fn()}
      />
    );

    expect(
      screen.getByText(
        'Features.dashboard.details.stepOf:{"step":2,"total":4,"status":"Features.dashboard.table.row.status.preparing"}'
      )
    ).toBeInTheDocument();
    expect(
      screen.getByText('Features.dashboard.details.statusDescription.preparing')
    ).toBeInTheDocument();
  });

  it('shows the read-only banner and returns to history from the footer', async () => {
    const user = userEvent.setup();
    const onOpenChange = vi.fn();
    render(
      <OrderDetailsDialog
        open
        mode="readOnly"
        view={makeView('completed', { deliveryFee: '3.50', total: '23.50' })}
        onOpenChange={onOpenChange}
      />
    );

    expect(screen.getByText('Features.dashboard.details.readOnlyBanner')).toBeInTheDocument();
    await user.click(
      screen.getByRole('button', { name: 'Features.dashboard.details.backToHistory' })
    );
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('copies the order id, phone, and address with compact copy actions', async () => {
    const user = userEvent.setup();
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    });
    render(
      <OrderDetailsDialog
        open
        mode="manage"
        view={makeView('preparing')}
        drivers={[]}
        onUpdated={vi.fn()}
      />
    );

    const addressButton = screen.getByRole('button', {
      name: 'Features.dashboard.details.copyAddress',
    });
    expect(addressButton).toHaveClass('size-11');
    expect(addressButton).not.toHaveTextContent('Features.dashboard.details.copyAddress');
    await user.click(addressButton);
    await waitFor(() => expect(writeText).toHaveBeenCalledWith('Calle 1'));

    await user.click(screen.getByRole('button', { name: 'Features.dashboard.details.copyPhone' }));
    await waitFor(() => expect(writeText).toHaveBeenCalledWith('5491133333333'));

    await user.click(
      screen.getByRole('button', { name: 'Features.dashboard.details.copyOrderId' })
    );
    await waitFor(() => expect(writeText).toHaveBeenCalledWith('ORDER-12'));
  });

  it('shows an assigned driver as a handoff fact while delivery setup is active', () => {
    render(
      <OrderDetailsDialog
        open
        mode="manage"
        view={makeView('preparing', {
          deliveryFee: '3.50',
          total: '23.50',
          deliveredBy: { id: 'driver-1', name: 'Dana Driver' },
        })}
        drivers={[{ id: 'driver-1', name: 'Dana Driver' }]}
        onUpdated={vi.fn()}
      />
    );

    const handoff = screen.getByRole('region', {
      name: 'Features.dashboard.details.contactAndHandoff',
    });
    expect(within(handoff).getByText('Dana Driver')).toBeInTheDocument();
  });

  it('shows the assigned or unassigned driver fact independent of status or mode', () => {
    const expectDriverFact = (name?: string) => {
      const handoff = screen.getByRole('region', {
        name: 'Features.dashboard.details.contactAndHandoff',
      });
      expect(
        within(handoff).getByText(/Features\.dashboard\.details\.deliveryDriver/)
      ).toBeInTheDocument();
      if (name) {
        expect(within(handoff).getByText(name)).toBeInTheDocument();
        expect(
          within(handoff).queryByText('Features.dashboard.details.unassignedDriver')
        ).not.toBeInTheDocument();
      } else {
        expect(
          within(handoff).getByText('Features.dashboard.details.unassignedDriver')
        ).toBeInTheDocument();
      }
    };
    const { rerender } = render(
      <OrderDetailsDialog
        open
        mode="manage"
        view={makeView('preparing')}
        drivers={[]}
        onUpdated={vi.fn()}
      />
    );
    expectDriverFact();

    rerender(
      <OrderDetailsDialog
        open
        mode="readOnly"
        view={makeView('completed', { deliveryFee: '3.50', total: '23.50' })}
        onOpenChange={vi.fn()}
      />
    );
    expectDriverFact();

    rerender(
      <OrderDetailsDialog
        open
        mode="manage"
        view={makeView('completed', {
          deliveryFee: '3.50',
          total: '23.50',
          deliveredBy: { id: 'driver-1', name: 'Dana Driver' },
        })}
        drivers={[]}
        onUpdated={vi.fn()}
      />
    );
    expectDriverFact('Dana Driver');
  });
});
