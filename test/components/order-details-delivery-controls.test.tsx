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
    expect(driverSelect).toHaveAttribute('data-slot', 'select');
    expect(driverSelect).toHaveClass(
      'h-9',
      'w-full',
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
});
