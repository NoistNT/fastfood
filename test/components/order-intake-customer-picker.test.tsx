import type { CustomerRecord } from '@/modules/customers/types';
import type { IntakeCustomerPickerModel } from '@/modules/dashboard/intake-customer';
import type { OrderIntakeFormValues } from '@/modules/dashboard/intake-schema';

import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useRef } from 'react';
import { useForm } from 'react-hook-form';
import { describe, expect, it, vi } from 'vitest';

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}));

import { OrderIntakeCustomerPicker } from '@/modules/dashboard/components/order-intake-customer-picker';
import { Form } from '@/modules/core/ui/form';

const ana: CustomerRecord = {
  id: 'c1',
  name: 'Ana',
  phoneNumber: '5491123456789',
  address: 'Calle 1',
  notes: 'Portón verde',
};

function pickerModel(
  overrides: Partial<IntakeCustomerPickerModel> = {}
): IntakeCustomerPickerModel {
  return {
    mode: 'search',
    selectedCustomer: null,
    selectedPhoneMissing: false,
    query: '',
    visibleResults: [],
    isSearching: false,
    searchActive: false,
    showSearching: false,
    activeResultIndex: -1,
    onQueryChange: vi.fn(),
    onSearchKeyDown: vi.fn(),
    onActivateResult: vi.fn(),
    onSelectCustomer: vi.fn(),
    onStartCreateCustomer: vi.fn(),
    onBackToSearch: vi.fn(),
    onChangeCustomer: vi.fn(),
    ...overrides,
  };
}

function PickerHarness({ customer }: { customer: IntakeCustomerPickerModel }) {
  const form = useForm<OrderIntakeFormValues>({
    defaultValues: {
      personName: '',
      personPhone: '',
      personAddress: '',
      personNotes: '',
      items: [],
      orderType: 'pickup',
      source: 'phone',
      paymentMethod: 'cash',
      paymentStatus: 'unpaid',
      deliveryAddress: '',
      deliveryFee: '',
      notes: '',
    },
  });
  const searchInputRef = useRef<HTMLInputElement>(null);

  return (
    <Form {...form}>
      <OrderIntakeCustomerPicker
        form={form}
        searchInputRef={searchInputRef}
        customer={customer}
      />
    </Form>
  );
}

describe('OrderIntakeCustomerPicker', () => {
  it('renders combobox ARIA wiring and delegates search interactions', () => {
    const customer = pickerModel({
      query: 'ana',
      visibleResults: [ana],
      searchActive: true,
      activeResultIndex: 0,
    });
    render(<PickerHarness customer={customer} />);

    const combobox = screen.getByRole('combobox', { name: 'searchPlaceholder' });
    expect(combobox).toHaveValue('ana');
    expect(combobox).toHaveAttribute('aria-expanded', 'true');
    expect(combobox).toHaveAttribute('aria-controls', 'customer-search-results');
    expect(combobox).toHaveAttribute('aria-autocomplete', 'list');
    expect(combobox).toHaveAttribute('aria-activedescendant', 'customer-option-c1');

    const option = screen.getByRole('option', { name: /Ana/ });
    expect(option).toHaveAttribute('aria-selected', 'true');

    fireEvent.change(combobox, { target: { value: 'an' } });
    expect(customer.onQueryChange).toHaveBeenCalledWith('an');

    fireEvent.keyDown(combobox, { key: 'ArrowDown' });
    expect(customer.onSearchKeyDown).toHaveBeenCalledTimes(1);

    fireEvent.mouseEnter(option);
    expect(customer.onActivateResult).toHaveBeenCalledWith(0);

    fireEvent.click(option);
    expect(customer.onSelectCustomer).toHaveBeenCalledWith(ana);
  });

  it('shows searching and empty-result create action states', async () => {
    const customer = pickerModel({
      query: 'Nueva',
      searchActive: true,
    });
    const user = userEvent.setup();
    const { rerender } = render(<PickerHarness customer={customer} />);

    expect(screen.getByText('searchEmpty')).toBeInTheDocument();
    await user.click(screen.getAllByRole('button', { name: 'createCustomerAction' })[0]);
    expect(customer.onStartCreateCustomer).toHaveBeenCalled();

    rerender(
      <PickerHarness
        customer={pickerModel({ ...customer, showSearching: true, isSearching: true })}
      />
    );
    expect(screen.getAllByText('searching').length).toBeGreaterThan(0);
  });

  it('renders create-mode fields and delegates back to search', async () => {
    const customer = pickerModel({ mode: 'create' });
    const user = userEvent.setup();
    render(<PickerHarness customer={customer} />);

    expect(screen.getByLabelText('name')).toBeInTheDocument();
    expect(screen.getByLabelText('phone')).toBeInTheDocument();
    expect(screen.getByLabelText('customerAddress')).toBeInTheDocument();
    expect(screen.getByLabelText('customerNotes')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'backToSearch' }));
    expect(customer.onBackToSearch).toHaveBeenCalled();
  });

  it('renders selected customer summary, missing-phone alert, and change action', async () => {
    const customer = pickerModel({
      selectedCustomer: ana,
      selectedPhoneMissing: true,
    });
    const user = userEvent.setup();
    render(<PickerHarness customer={customer} />);

    expect(screen.getByText(/selectedLabel/)).toBeInTheDocument();
    expect(screen.getByText('Ana')).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent('phoneRequired');
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'change' }));
    expect(customer.onChangeCustomer).toHaveBeenCalled();
  });
});
