import type { OrderDetailsData } from '@/modules/orders/types';

import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}));

import { OrderDetailsDeliveryControls } from '@/modules/orders/components/order-details-delivery-controls';

const order: OrderDetailsData = {
  id: 'order-1',
  subtotal: '20.00',
  deliveryFee: '3.50',
  total: '23.50',
  status: 'preparing',
  source: 'phone',
  orderType: 'delivery',
  paymentMethod: 'cash',
  paymentStatus: 'paid',
  contactName: 'Jane Smith',
  contactPhone: '5491133333333',
  deliveryAddress: 'Calle 1',
  notes: '',
  createdAt: new Date('2026-01-01T00:00:00Z'),
  takenBy: null,
  deliveredBy: null,
};

describe('OrderDetailsDeliveryControls', () => {
  it('renders the driver select with shared styling and forwards changes', async () => {
    const user = userEvent.setup();
    const onDriverChange = vi.fn();

    render(
      <OrderDetailsDeliveryControls
        order={order}
        drivers={[{ id: 'driver-1', name: 'Dana Driver' }]}
        feeInput="3.50"
        onFeeInputChange={vi.fn()}
        onSaveFee={vi.fn()}
        onDriverChange={onDriverChange}
        isFeeSaving={false}
        isDriverSaving={false}
      />
    );

    const driverSelect = screen.getByLabelText('deliveryDriver');
    expect(driverSelect.tagName).toBe('SELECT');
    expect(driverSelect).toHaveAttribute('data-slot', 'select');
    expect(driverSelect).toHaveClass('w-full');

    await user.selectOptions(driverSelect, 'driver-1');
    expect(onDriverChange).toHaveBeenCalledWith('driver-1');
  });

  it('disables the driver select while the assignment is saving', () => {
    render(
      <OrderDetailsDeliveryControls
        order={order}
        drivers={[{ id: 'driver-1', name: 'Dana Driver' }]}
        feeInput="3.50"
        onFeeInputChange={vi.fn()}
        onSaveFee={vi.fn()}
        onDriverChange={vi.fn()}
        isFeeSaving={false}
        isDriverSaving
      />
    );

    expect(screen.getByLabelText('deliveryDriver')).toBeDisabled();
  });

  it('uses attention for hints: fee first, then driver only after the fee is set', () => {
    const { rerender } = render(
      <OrderDetailsDeliveryControls
        order={{ ...order, status: 'pending', deliveryFee: null }}
        drivers={[]}
        feeInput=""
        onFeeInputChange={vi.fn()}
        onSaveFee={vi.fn()}
        onDriverChange={vi.fn()}
        isFeeSaving={false}
        isDriverSaving={false}
      />
    );

    expect(screen.getByText('deliveryFeeHint')).toBeInTheDocument();
    expect(screen.queryByText('deliveryDriverHint')).not.toBeInTheDocument();

    rerender(
      <OrderDetailsDeliveryControls
        order={{ ...order, status: 'pending', deliveryFee: '0.00' }}
        drivers={[]}
        feeInput="0.00"
        onFeeInputChange={vi.fn()}
        onSaveFee={vi.fn()}
        onDriverChange={vi.fn()}
        isFeeSaving={false}
        isDriverSaving={false}
      />
    );

    expect(screen.queryByText('deliveryFeeHint')).not.toBeInTheDocument();
    expect(screen.getByText('deliveryDriverHint')).toBeInTheDocument();

    rerender(
      <OrderDetailsDeliveryControls
        order={{
          ...order,
          status: 'pending',
          deliveryFee: '0.00',
          deliveredBy: { id: 'driver-1', name: 'Dana Driver' },
        }}
        drivers={[]}
        feeInput="0.00"
        onFeeInputChange={vi.fn()}
        onSaveFee={vi.fn()}
        onDriverChange={vi.fn()}
        isFeeSaving={false}
        isDriverSaving={false}
      />
    );

    expect(screen.queryByText('deliveryFeeHint')).not.toBeInTheDocument();
    expect(screen.queryByText('deliveryDriverHint')).not.toBeInTheDocument();
  });
});
