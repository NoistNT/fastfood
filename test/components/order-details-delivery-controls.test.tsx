import type { ComponentProps } from 'react';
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
  deliveryDirections: '',
  deliveryNotes: '',
  notes: '',
  createdAt: new Date('2026-01-01T00:00:00Z'),
  takenBy: null,
  deliveredBy: null,
};

type ControlsProps = ComponentProps<typeof OrderDetailsDeliveryControls>;

function controlsProps(overrides: Partial<ControlsProps> = {}): ControlsProps {
  return {
    order,
    drivers: [{ id: 'driver-1', name: 'Dana Driver' }],
    showAttentionHints: true,
    fee: {
      input: '3.50',
      error: undefined,
      dirty: false,
      saved: false,
      saving: false,
      onChange: vi.fn(),
      onSave: vi.fn(),
    },
    driver: {
      value: '',
      dirty: false,
      saved: false,
      saving: false,
      onChange: vi.fn(),
      onSave: vi.fn(),
    },
    ...overrides,
  };
}

function renderControls(overrides: Partial<ControlsProps> = {}) {
  const props = controlsProps(overrides);
  const view = render(<OrderDetailsDeliveryControls {...props} />);
  return { props, view };
}

describe('OrderDetailsDeliveryControls', () => {
  it('renders the driver select with shared styling and forwards changes', async () => {
    const user = userEvent.setup();
    const { props } = renderControls();

    const driverSelect = screen.getByLabelText('deliveryDriver');
    expect(driverSelect.tagName).toBe('SELECT');
    expect(driverSelect).toHaveAttribute('data-slot', 'select');
    expect(driverSelect).toHaveClass('w-full');
    expect(screen.getByRole('button', { name: 'saveDriver' })).toBeDisabled();

    await user.selectOptions(driverSelect, 'driver-1');
    expect(props.driver.onChange).toHaveBeenCalledWith('driver-1');
  });

  it('enables explicit save actions only for dirty, valid values', async () => {
    const user = userEvent.setup();
    const fee = { ...controlsProps().fee, dirty: true };
    const driver = { ...controlsProps().driver, dirty: true };
    const { props, view } = renderControls({ fee, driver });

    const saveFee = screen.getByRole('button', { name: 'saveFee' });
    const saveDriver = screen.getByRole('button', { name: 'saveDriver' });
    expect(saveFee).toBeEnabled();
    expect(saveDriver).toBeEnabled();

    await user.click(saveFee);
    await user.click(saveDriver);
    expect(props.fee.onSave).toHaveBeenCalled();
    expect(props.driver.onSave).toHaveBeenCalled();

    view.rerender(
      <OrderDetailsDeliveryControls
        {...props}
        fee={{ ...props.fee, dirty: false, saved: true }}
        driver={{ ...props.driver, dirty: false, saved: true }}
      />
    );
    expect(screen.getByRole('button', { name: 'saveFee' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'saveDriver' })).toBeDisabled();
    expect(screen.getAllByText('saved')).toHaveLength(1);
  });

  it('disables the driver select while the assignment is saving', () => {
    renderControls({
      driver: { ...controlsProps().driver, saving: true },
    });

    expect(screen.getByLabelText('deliveryDriver')).toBeDisabled();
    expect(screen.getByRole('button', { name: 'savingDriver' })).toBeDisabled();
  });

  it('shows inline fee validation with aria wiring and disables saving', () => {
    renderControls({
      fee: {
        ...controlsProps().fee,
        input: 'abc',
        dirty: true,
        error: 'deliveryFeeInvalid',
      },
    });

    const feeInput = screen.getByLabelText('deliveryFee');
    expect(feeInput).toHaveAttribute('aria-invalid', 'true');
    expect(feeInput).toHaveAttribute('aria-describedby', 'detail-delivery-fee-error');
    expect(screen.getByRole('alert')).toHaveTextContent('deliveryFeeInvalid');
    expect(screen.getByRole('button', { name: 'saveFee' })).toBeDisabled();
  });

  it('uses attention for hints: fee first, then driver only after the fee is set', () => {
    const { props, view } = renderControls({
      order: { ...order, status: 'pending', deliveryFee: null },
      drivers: [],
      fee: { ...controlsProps().fee, input: '' },
    });

    expect(screen.getByText('deliveryFeeHint')).toBeInTheDocument();
    expect(screen.queryByText('deliveryDriverHint')).not.toBeInTheDocument();

    view.rerender(
      <OrderDetailsDeliveryControls
        {...props}
        order={{ ...order, status: 'pending', deliveryFee: '0.00' }}
        drivers={[]}
        fee={{ ...props.fee, input: '0.00' }}
      />
    );

    expect(screen.queryByText('deliveryFeeHint')).not.toBeInTheDocument();
    expect(screen.getByText('deliveryDriverHint')).toBeInTheDocument();

    view.rerender(
      <OrderDetailsDeliveryControls
        {...props}
        order={{
          ...order,
          status: 'pending',
          deliveryFee: '0.00',
          deliveredBy: { id: 'driver-1', name: 'Dana Driver' },
        }}
        drivers={[]}
        fee={{ ...props.fee, input: '0.00' }}
        driver={{ ...props.driver, value: 'driver-1' }}
      />
    );

    expect(screen.queryByText('deliveryFeeHint')).not.toBeInTheDocument();
    expect(screen.queryByText('deliveryDriverHint')).not.toBeInTheDocument();
  });
});
