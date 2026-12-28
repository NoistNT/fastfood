import type { CustomerRecord } from '@/modules/customers/types';
import type { IntakeCustomerPickerModel } from '@/modules/dashboard/intake-customer';
import type { OrderIntakeFormValues } from '@/modules/dashboard/intake-schema';

import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useEffect, useRef } from 'react';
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
  addresses: [{ id: 'a1', address: 'Calle 1', directions: 'Portón verde', isDefault: true }],
};

function pickerModel(
  overrides: Partial<IntakeCustomerPickerModel> = {}
): IntakeCustomerPickerModel {
  return {
    mode: 'search',
    selectedCustomer: null,
    selectedPhoneMissing: false,
    phoneRequired: false,
    query: '',
    visibleResults: [],
    isSearching: false,
    searchActive: false,
    searchError: false,
    activeResultIndex: -1,
    handleQueryChange: vi.fn(),
    handleSearchKeyDown: vi.fn(),
    activateResult: vi.fn(),
    selectCustomer: vi.fn(),
    retrySearch: vi.fn(),
    startCreateCustomer: vi.fn(),
    startCreateCustomerForSelected: vi.fn(),
    backToSearch: vi.fn(),
    changeCustomer: vi.fn(),
    ...overrides,
  };
}

function PickerHarness({
  customer,
  orderType = 'pickup',
}: {
  customer: IntakeCustomerPickerModel;
  orderType?: OrderIntakeFormValues['orderType'];
}) {
  const form = useForm<OrderIntakeFormValues>({
    defaultValues: {
      personName: '',
      personPhone: '',
      personAddress: '',
      personDirections: '',
      items: [],
      orderType,
      source: 'phone',
      paymentMethod: null,
      paymentStatus: 'unpaid',
      savedAddressId: '',
      saveAddress: true,
      deliveryAddress: '',
      deliveryDirections: '',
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
        orderType={orderType}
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
    expect(screen.getByRole('listbox')).toHaveClass('rounded-md', 'bg-popover');

    fireEvent.change(combobox, { target: { value: 'an' } });
    expect(customer.handleQueryChange).toHaveBeenCalledWith('an');

    fireEvent.keyDown(combobox, { key: 'ArrowDown' });
    expect(customer.handleSearchKeyDown).toHaveBeenCalledTimes(1);

    fireEvent.mouseEnter(option);
    expect(customer.activateResult).toHaveBeenCalledWith(0);

    fireEvent.click(option);
    expect(customer.selectCustomer).toHaveBeenCalledWith(ana);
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
    expect(customer.startCreateCustomer).toHaveBeenCalled();

    rerender(<PickerHarness customer={pickerModel({ ...customer, isSearching: true })} />);
    expect(screen.getAllByText('searching').length).toBeGreaterThan(0);
  });

  it('renders create-mode fields and delegates back to search', async () => {
    const customer = pickerModel({ mode: 'create', phoneRequired: true });
    const user = userEvent.setup();
    render(<PickerHarness customer={customer} />);

    expect(screen.getByLabelText(/^name/)).toBeInTheDocument();
    expect(screen.getByLabelText(/^phone/)).toBeInTheDocument();
    const address = screen.getByLabelText(/^customerAddress/);
    expect(address).toBeInTheDocument();
    expect(screen.queryByLabelText(/^customerDirections/)).not.toBeInTheDocument();
    fireEvent.change(address, { target: { value: 'Av. Santa Fe 1850' } });
    expect(screen.getByLabelText(/^customerDirections/)).toBeInTheDocument();
    expect(screen.getByText('phoneRequiredHint')).toBeInTheDocument();
    expect(screen.getByLabelText(/^name/)).toHaveAttribute('maxlength', '120');
    expect(screen.getByLabelText(/^phone/)).toHaveAttribute('maxlength', '40');
    expect(address.tagName).toBe('TEXTAREA');
    await user.click(screen.getByRole('button', { name: 'backToSearch' }));
    expect(customer.backToSearch).toHaveBeenCalled();
  });

  it('hides the customer address fields for first-time delivery orders', () => {
    const customer = pickerModel({ mode: 'create', phoneRequired: true });
    render(
      <PickerHarness
        customer={customer}
        orderType="delivery"
      />
    );

    expect(screen.getByLabelText(/^name/)).toBeInTheDocument();
    expect(screen.getByLabelText(/^phone/)).toBeInTheDocument();
    expect(screen.queryByLabelText(/^customerAddress/)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/^customerDirections/)).not.toBeInTheDocument();
  });

  it('shows the optional phone helper when phone is not required', () => {
    const customer = pickerModel({ mode: 'create', phoneRequired: false });
    render(<PickerHarness customer={customer} />);

    expect(screen.getByText('phoneOptional')).toBeInTheDocument();
    expect(screen.queryByText('phoneRequiredHint')).not.toBeInTheDocument();
  });

  it('renders a distinct search failure with retry and hides create actions', async () => {
    const customer = pickerModel({
      query: 'ana',
      searchActive: true,
      searchError: true,
    });
    const user = userEvent.setup();
    render(<PickerHarness customer={customer} />);

    expect(screen.getByRole('alert')).toHaveTextContent('searchFailed');
    expect(screen.queryByText('searchEmpty')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'createCustomerAction' })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'retry' }));
    expect(customer.retrySearch).toHaveBeenCalled();
  });

  it('wires the customer validation error to the combobox and clears it on query change', () => {
    const customer = pickerModel({ query: 'an' });
    function ErrorPickerHarness() {
      const form = useForm<OrderIntakeFormValues>({
        defaultValues: {
          personName: '',
          personPhone: '',
          personAddress: '',
          personDirections: '',
          items: [],
          orderType: 'pickup',
          source: 'phone',
          paymentMethod: null,
          paymentStatus: 'unpaid',
          savedAddressId: '',
          deliveryAddress: '',
          deliveryDirections: '',
          deliveryFee: '',
          notes: '',
        },
      });
      useEffect(() => {
        form.setError('personName', { message: 'customerRequired' });
      }, [form]);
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
    render(<ErrorPickerHarness />);

    const combobox = screen.getByRole('combobox', { name: 'searchPlaceholder' });
    expect(combobox).toHaveAttribute('aria-invalid', 'true');
    expect(combobox).toHaveAttribute('aria-describedby', 'intake-customer-error');
    expect(screen.getByText('customerRequired')).toBeInTheDocument();

    fireEvent.change(combobox, { target: { value: 'ana' } });
    expect(customer.handleQueryChange).toHaveBeenCalledWith('ana');
    expect(combobox).toHaveAttribute('aria-invalid', 'false');
    expect(combobox).not.toHaveAttribute('aria-describedby');
  });

  it('renders selected customer summary, missing-phone alert, and clear actions', async () => {
    const customer = pickerModel({
      selectedCustomer: ana,
      selectedPhoneMissing: true,
    });
    const user = userEvent.setup();
    render(<PickerHarness customer={customer} />);

    expect(screen.getByText('Ana')).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent('phoneRequired');
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'change' }));
    expect(customer.changeCustomer).toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'createWithPhoneAction' }));
    expect(customer.startCreateCustomerForSelected).toHaveBeenCalled();
  });

  it('shows the two-character search hint and formatted phone numbers', () => {
    const hint = pickerModel({ query: 'a' });
    const { unmount } = render(<PickerHarness customer={hint} />);
    expect(screen.getByText('searchMinChars')).toBeInTheDocument();
    unmount();

    const selected = pickerModel({ selectedCustomer: ana });
    render(<PickerHarness customer={selected} />);
    expect(screen.getByText('+54 9 11 2345-6789')).toBeInTheDocument();
  });

  it('shows the usual saved address and directions, not other saved addresses', () => {
    const multi = {
      ...ana,
      addresses: [
        { id: 'a1', address: 'Calle 1', directions: 'Portón viejo', isDefault: false },
        { id: 'a2', address: 'Calle 2', directions: 'Timbre 4', isDefault: true },
      ],
    };
    const selected = pickerModel({ selectedCustomer: multi });
    render(<PickerHarness customer={selected} />);

    expect(screen.getByText('Calle 2')).toBeInTheDocument();
    expect(screen.getByText(/Timbre 4/)).toBeInTheDocument();
    expect(screen.queryByText('Calle 1')).not.toBeInTheDocument();
    expect(screen.queryByText(/Portón viejo/)).not.toBeInTheDocument();
  });
});
