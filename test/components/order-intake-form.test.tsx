import type { CustomerRecord } from '@/modules/customers/types';
import type { ReactElement } from 'react';

import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { pushMock, refreshMock } = vi.hoisted(() => ({
  pushMock: vi.fn(),
  refreshMock: vi.fn(),
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: pushMock,
    refresh: refreshMock,
  }),
}));

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
  useLocale: () => 'en',
}));

vi.mock('@/modules/auth/context/auth-context', () => ({
  useAuth: () => ({ user: { id: 'u-test', name: 'Sam', email: null, roles: [] } }),
}));

vi.mock('@/modules/core/hooks/use-toast', () => ({
  toast: vi.fn(),
}));

import { toast } from '@/modules/core/hooks/use-toast';
import OrderIntakeForm from '@/modules/dashboard/components/order-intake-form';

vi.stubGlobal(
  'ResizeObserver',
  class {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
);

const customers: CustomerRecord[] = [
  {
    id: 'c1',
    name: 'Ana',
    phoneNumber: '5491123456789',
    addresses: [{ id: 'a1', address: 'Calle 1', directions: 'Portón verde', isDefault: true }],
  },
  {
    id: 'c2',
    name: 'Beto',
    phoneNumber: null,
    addresses: [],
  },
];

let searchCustomers: CustomerRecord[] = [];

function jsonResponse(payload: unknown, ok = true) {
  return Promise.resolve({
    ok,
    json: () => Promise.resolve(payload),
  });
}

const createdOrder = {
  id: 'o1',
  customerId: 'c1',
  subtotal: '10.00',
  deliveryFee: null,
  total: '10.00',
  status: 'pending',
  orderType: 'pickup',
  source: 'phone',
  paymentMethod: null,
  paymentStatus: 'unpaid',
};

function setupFetch() {
  global.fetch = vi.fn((input: RequestInfo | URL) => {
    const url = String(input);
    if (url === '/api/csrf') {
      return jsonResponse({ success: true, data: { csrf_token: 'token' } });
    }
    if (url.startsWith('/api/customers/search')) {
      return jsonResponse({ data: { customers: searchCustomers } });
    }
    if (url === '/api/dashboard/orders') {
      return jsonResponse({ success: true, data: createdOrder });
    }
    return jsonResponse({ data: {} }, false);
  }) as unknown as typeof fetch;
}

const productOptions = [
  { id: 1, name: 'Burger', price: '10.00' },
  { id: 2, name: 'Fries', price: '5.50' },
];

async function renderReadyForm(products = productOptions) {
  render(<OrderIntakeForm products={products} />);
  await screen.findByPlaceholderText('searchPlaceholder');
  return userEvent.setup();
}

async function selectExisting(user: ReturnType<typeof userEvent.setup>, query: string) {
  searchCustomers = customers;
  const searchBox = screen.getByPlaceholderText('searchPlaceholder');
  await user.type(searchBox, query);
  await user.click(
    await screen.findByRole('option', {
      name: query.toLowerCase().includes('beto') ? /Beto/ : /Ana/,
    })
  );
}

async function createNewCustomer(
  user: ReturnType<typeof userEvent.setup>,
  name: string,
  phone: string
) {
  searchCustomers = [];
  await user.type(screen.getByPlaceholderText('searchPlaceholder'), name);
  await user.click(await screen.findByRole('button', { name: 'createCustomerAction' }));
  const nameInput = screen.getByLabelText(/^name/);
  await user.clear(nameInput);
  await user.type(nameInput, name);
  if (phone) {
    await user.type(screen.getByLabelText(/^phone/), phone);
  }
}

async function addItemWithProduct(
  user: ReturnType<typeof userEvent.setup>,
  productName = 'Burger'
) {
  const search = await screen.findByRole('combobox', { name: 'productSearchLabel' });
  await user.type(search, productName);
  const option = await screen.findByRole('option', { name: new RegExp(productName) });
  expect(option.parentElement).toHaveClass('rounded-md', 'bg-popover');
  await user.click(option);
}

beforeEach(() => {
  vi.clearAllMocks();
  sessionStorage.clear();
  searchCustomers = [];
  setupFetch();
});

describe('OrderIntakeForm', () => {
  it('blocks submission without a customer or items and links errors', async () => {
    const user = await renderReadyForm();

    await user.click(screen.getByRole('button', { name: 'submit' }));

    expect(await screen.findByText('customerRequired')).toBeInTheDocument();
    expect(await screen.findAllByText('itemsRequired')).not.toHaveLength(0);
    const summary = document.getElementById('intake-error-summary');
    expect(summary).toHaveTextContent('validationErrorCount');
    expect(summary?.querySelectorAll('button').length).toBeGreaterThan(1);
    expect(pushMock).not.toHaveBeenCalled();
  });

  it('searches customers, formats phone numbers, and submits the selected id', async () => {
    const user = await renderReadyForm();
    searchCustomers = customers;

    await user.type(screen.getByPlaceholderText('searchPlaceholder'), 'ana');

    expect(await screen.findByText('Calle 1')).toBeInTheDocument();
    expect(screen.getByText('5 491 123 456 789')).toBeInTheDocument();
    expect(screen.getByText(/Portón verde/)).toBeInTheDocument();
    const searchCall = (global.fetch as ReturnType<typeof vi.fn>).mock.calls.find(([url]) =>
      String(url).startsWith('/api/customers/search')
    );
    expect(searchCall?.[1]).toMatchObject({
      method: 'POST',
      body: JSON.stringify({ query: 'ana' }),
    });

    await user.click(screen.getByRole('option', { name: /Ana/ }));
    await addItemWithProduct(user);
    await user.click(screen.getByRole('button', { name: 'submit' }));

    await waitFor(() => expect(pushMock).toHaveBeenCalledWith('/dashboard/orders'));
    const call = (global.fetch as ReturnType<typeof vi.fn>).mock.calls.find(
      ([url]) => String(url) === '/api/dashboard/orders'
    ) as [string, RequestInit];
    const body = JSON.parse(String(call[1].body));
    expect(body.customerId).toBe('c1');
    expect(body.paymentMethod).toBeNull();
    expect(body.items).toHaveLength(1);
  });

  it('selects by exact phone and supports combobox keyboard selection', async () => {
    const user = await renderReadyForm();
    searchCustomers = customers;
    const searchBox = screen.getByPlaceholderText('searchPlaceholder');
    await user.type(searchBox, '5491123456789');
    expect(await screen.findByText('Ana')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'change' }));

    const nextSearchBox = await screen.findByPlaceholderText('searchPlaceholder');
    await user.type(nextSearchBox, 'an');
    await screen.findByRole('option', { name: /Ana/ });
    await user.keyboard('{ArrowDown}{Enter}');
    expect(await screen.findByText('Ana')).toBeInTheDocument();
  });

  it('shows a two-character hint and hides create below threshold', async () => {
    const user = await renderReadyForm();
    await user.type(screen.getByPlaceholderText('searchPlaceholder'), 'a');
    expect(screen.getByText('searchMinChars')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'createCustomerAction' })).not.toBeInTheDocument();
    expect(screen.queryByRole('option')).not.toBeInTheDocument();
  });

  it('creates a first-time delivery customer with one address path and default-checked saving', async () => {
    const user = await renderReadyForm();
    await createNewCustomer(user, 'Carla', '5491123456789');
    await user.click(screen.getByRole('radio', { name: 'delivery' }));
    expect(screen.queryByLabelText(/^customerAddress/)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/^customerDirections/)).not.toBeInTheDocument();
    expect(
      screen.queryByRole('radiogroup', { name: 'deliveryDestination' })
    ).not.toBeInTheDocument();
    const saveCheckbox = screen.getByRole('checkbox', { name: /saveAddressToCustomer/ });
    expect(saveCheckbox).toBeChecked();
    expect(screen.getByText('saveAddressHint')).toBeInTheDocument();
    await user.type(await screen.findByLabelText(/^address(?!Directions)/), 'Calle 9');
    await user.type(await screen.findByLabelText(/^addressDirections/), 'Portón azul');
    await user.type(
      await screen.findByLabelText(/^deliveryInstructions/),
      'In front of the workshop '
    );
    await user.type(await screen.findByLabelText(/^kitchenNotes/), 'No tomato ');
    await addItemWithProduct(user);
    await user.click(screen.getByRole('button', { name: 'submit' }));

    await waitFor(() => expect(pushMock).toHaveBeenCalledWith('/dashboard/orders'));
    const call = (global.fetch as ReturnType<typeof vi.fn>).mock.calls.find(
      ([url]) => String(url) === '/api/dashboard/orders'
    ) as [string, RequestInit];
    const body = JSON.parse(String(call[1].body));
    expect(body.customer).toEqual({
      name: 'Carla',
      phoneNumber: '5491123456789',
      addresses: [],
    });
    expect(body.savedAddressId).toBeNull();
    expect(body.saveAddress).toBe(true);
    expect(body.deliveryAddress).toBe('Calle 9');
    expect(body.deliveryDirections).toBe('Portón azul');
    expect(body.deliveryNotes).toBe('In front of the workshop');
    expect(body.notes).toBe('No tomato');
  });

  it('creates a first-time delivery customer with an unchecked one-off address', async () => {
    const user = await renderReadyForm();
    await createNewCustomer(user, 'Carla', '5491123456789');
    await user.click(screen.getByRole('radio', { name: 'delivery' }));
    await user.click(screen.getByRole('checkbox', { name: /saveAddressToCustomer/ }));
    expect(screen.getByRole('checkbox', { name: /saveAddressToCustomer/ })).not.toBeChecked();
    await user.type(await screen.findByLabelText(/^address(?!Directions)/), 'Calle 9');
    await addItemWithProduct(user);
    await user.click(screen.getByRole('button', { name: 'submit' }));

    await waitFor(() => expect(pushMock).toHaveBeenCalledWith('/dashboard/orders'));
    const call = (global.fetch as ReturnType<typeof vi.fn>).mock.calls.find(
      ([url]) => String(url) === '/api/dashboard/orders'
    ) as [string, RequestInit];
    expect(JSON.parse(String(call[1].body))).toMatchObject({
      customer: { name: 'Carla', phoneNumber: '5491123456789', addresses: [] },
      saveAddress: false,
      deliveryAddress: 'Calle 9',
      deliveryDirections: null,
    });
  });

  it('quick-adds products, increments existing items, and validates quantity on blur', async () => {
    const user = await renderReadyForm();
    await selectExisting(user, 'ana');
    await addItemWithProduct(user);
    await addItemWithProduct(user);
    expect(screen.getByText('2×')).toBeInTheDocument();

    const quantity = screen.getByLabelText('quantity 1');
    fireEvent.change(quantity, { target: { value: '' } });
    expect(screen.queryByText('quantityInvalid')).not.toBeInTheDocument();
    fireEvent.blur(quantity);
    expect(await screen.findByText('quantityInvalid')).toBeInTheDocument();
    fireEvent.change(quantity, { target: { value: '1' } });
    expect(screen.queryByText('quantityInvalid')).not.toBeInTheDocument();
  });

  it('reveals payment method only when paid and requires it', async () => {
    const user = await renderReadyForm();
    await selectExisting(user, 'ana');
    await addItemWithProduct(user);

    expect(screen.queryByRole('radio', { name: 'cash' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('radio', { name: 'paid' }));
    expect(screen.getByRole('radio', { name: 'cash' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'submit' }));
    expect(await screen.findByText('paymentMethodRequired')).toBeInTheDocument();

    await user.click(screen.getByRole('radio', { name: 'transfer' }));
    await user.click(screen.getByRole('button', { name: 'submit' }));
    await waitFor(() => expect(pushMock).toHaveBeenCalledWith('/dashboard/orders'));
    const call = (global.fetch as ReturnType<typeof vi.fn>).mock.calls.find(
      ([url]) => String(url) === '/api/dashboard/orders'
    ) as [string, RequestInit];
    expect(JSON.parse(String(call[1].body))).toMatchObject({
      paymentStatus: 'paid',
      paymentMethod: 'transfer',
    });
  });

  it('prefills the usual saved address read-only and validates delivery fee amounts', async () => {
    const user = await renderReadyForm();
    await selectExisting(user, 'ana');
    await user.click(screen.getByRole('radio', { name: 'delivery' }));
    const destination = await screen.findByRole('radiogroup', {
      name: 'deliveryDestination',
    });
    expect(within(destination).getByRole('radio', { name: /Calle 1/ })).toBeChecked();
    expect(within(destination).getByRole('radio', { name: /anotherAddress/ })).not.toBeChecked();
    expect(screen.queryByLabelText(/^address(?!Directions)/)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/^addressDirections/)).not.toBeInTheDocument();
    expect(screen.getByLabelText(/^deliveryInstructions/)).toBeInTheDocument();
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
    await user.type(screen.getByLabelText(/^deliveryInstructions/), 'Call on arrival');
    await addItemWithProduct(user);
    const fee = await screen.findByLabelText(/^deliveryFee/);
    await user.type(fee, '3.555');
    await user.click(screen.getByRole('button', { name: 'submit' }));
    expect(await screen.findByText('deliveryFeeInvalid')).toBeInTheDocument();
    await user.clear(fee);
    await user.click(screen.getByRole('button', { name: 'submit' }));
    await waitFor(() => expect(pushMock).toHaveBeenCalledWith('/dashboard/orders'));
    const call = (global.fetch as ReturnType<typeof vi.fn>).mock.calls.find(
      ([url]) => String(url) === '/api/dashboard/orders'
    ) as [string, RequestInit];
    expect(JSON.parse(String(call[1].body))).toMatchObject({
      savedAddressId: 'a1',
      saveAddress: false,
      deliveryAddress: null,
      deliveryDirections: null,
      deliveryNotes: 'Call on arrival',
    });
  });

  it('lists each saved address usual-first and shows the selected address directions read-only', async () => {
    const user = await renderReadyForm();
    searchCustomers = [
      {
        ...customers[0],
        addresses: [
          { id: 'a1', address: 'Calle 1', directions: 'Portón viejo', isDefault: false },
          { id: 'a2', address: 'Calle 2', directions: 'Timbre 4', isDefault: true },
        ],
      },
    ];
    await user.type(screen.getByPlaceholderText('searchPlaceholder'), 'ana');
    await user.click(await screen.findByRole('option', { name: /Ana/ }));
    await user.click(screen.getByRole('radio', { name: 'delivery' }));
    const destination = await screen.findByRole('radiogroup', {
      name: 'deliveryDestination',
    });
    const options = within(destination).getAllByRole('radio');
    expect(options[0]).toHaveAccessibleName(/Calle 2.*usual/i);
    expect(options[0]).toBeChecked();
    expect(options[1]).toHaveAccessibleName(/Calle 1/);
    expect(options[2]).toHaveAccessibleName(/anotherAddress/);

    await user.click(options[1]);
    expect(screen.getByText('Portón viejo')).toBeInTheDocument();
    await addItemWithProduct(user);
    await user.click(screen.getByRole('button', { name: 'submit' }));
    await waitFor(() => expect(pushMock).toHaveBeenCalledWith('/dashboard/orders'));
    const call = (global.fetch as ReturnType<typeof vi.fn>).mock.calls.find(
      ([url]) => String(url) === '/api/dashboard/orders'
    ) as [string, RequestInit];
    expect(JSON.parse(String(call[1].body))).toMatchObject({
      savedAddressId: 'a1',
      deliveryAddress: null,
      deliveryDirections: null,
    });
  });

  it('uses Another address with separate one-off directions and instructions', async () => {
    const user = await renderReadyForm();
    await selectExisting(user, 'ana');
    await user.click(screen.getByRole('radio', { name: 'delivery' }));
    const destination = await screen.findByRole('radiogroup', {
      name: 'deliveryDestination',
    });
    await user.click(within(destination).getByRole('radio', { name: /anotherAddress/ }));
    const saveCheckbox = await screen.findByRole('checkbox', {
      name: /saveAddressToCustomer/,
    });
    expect(saveCheckbox).toBeChecked();
    await user.type(await screen.findByLabelText(/^address(?!Directions)/), 'Otra calle 9');
    await user.type(screen.getByLabelText(/^addressDirections/), 'Portón azul');
    await user.type(screen.getByLabelText(/^deliveryInstructions/), 'Leave at door');
    await addItemWithProduct(user);
    await user.click(screen.getByRole('button', { name: 'submit' }));
    await waitFor(() => expect(pushMock).toHaveBeenCalledWith('/dashboard/orders'));
    const call = (global.fetch as ReturnType<typeof vi.fn>).mock.calls.find(
      ([url]) => String(url) === '/api/dashboard/orders'
    ) as [string, RequestInit];
    expect(JSON.parse(String(call[1].body))).toMatchObject({
      savedAddressId: null,
      saveAddress: true,
      deliveryAddress: 'Otra calle 9',
      deliveryDirections: 'Portón azul',
      deliveryNotes: 'Leave at door',
    });
  });

  it('lets staff uncheck saving an another address as a one-off', async () => {
    const user = await renderReadyForm();
    await selectExisting(user, 'ana');
    await user.click(screen.getByRole('radio', { name: 'delivery' }));
    const destination = await screen.findByRole('radiogroup', {
      name: 'deliveryDestination',
    });
    await user.click(within(destination).getByRole('radio', { name: /anotherAddress/ }));
    await user.click(screen.getByRole('checkbox', { name: /saveAddressToCustomer/ }));
    await user.type(await screen.findByLabelText(/^address(?!Directions)/), 'Otra calle 9');
    await addItemWithProduct(user);
    await user.click(screen.getByRole('button', { name: 'submit' }));
    await waitFor(() => expect(pushMock).toHaveBeenCalledWith('/dashboard/orders'));
    const call = (global.fetch as ReturnType<typeof vi.fn>).mock.calls.find(
      ([url]) => String(url) === '/api/dashboard/orders'
    ) as [string, RequestInit];
    expect(JSON.parse(String(call[1].body))).toMatchObject({
      savedAddressId: null,
      saveAddress: false,
      deliveryAddress: 'Otra calle 9',
    });
  });

  it('prompts on a similar address during intake and can save it separately', async () => {
    const user = await renderReadyForm();
    const similarCustomer: CustomerRecord = {
      ...customers[0],
      addresses: [
        {
          id: 'a1',
          address: 'Av. Siempre Viva 742, Buenos Aires',
          directions: 'Portón verde',
          isDefault: true,
        },
      ],
    };
    searchCustomers = [similarCustomer];
    await user.type(screen.getByPlaceholderText('searchPlaceholder'), 'ana');
    await user.click(await screen.findByRole('option', { name: /Ana/ }));
    await user.click(screen.getByRole('radio', { name: 'delivery' }));
    const destination = await screen.findByRole('radiogroup', {
      name: 'deliveryDestination',
    });
    await user.click(within(destination).getByRole('radio', { name: /anotherAddress/ }));
    await user.type(await screen.findByLabelText(/^address(?!Directions)/), 'Av. Siempre Viva 742');
    await user.type(screen.getByLabelText(/^addressDirections/), 'Timbre 9');
    await addItemWithProduct(user);
    await user.click(screen.getByRole('button', { name: 'submit' }));

    expect(await screen.findByText('similarAddressPrompt')).toBeInTheDocument();
    expect(
      (global.fetch as ReturnType<typeof vi.fn>).mock.calls.some(
        ([url]) => String(url) === '/api/dashboard/orders'
      )
    ).toBe(false);

    await user.click(screen.getByRole('button', { name: 'saveAsSeparate' }));
    await waitFor(() => expect(pushMock).toHaveBeenCalledWith('/dashboard/orders'));
    const call = (global.fetch as ReturnType<typeof vi.fn>).mock.calls.find(
      ([url]) => String(url) === '/api/dashboard/orders'
    ) as [string, RequestInit];
    expect(JSON.parse(String(call[1].body))).toMatchObject({
      savedAddressId: null,
      saveAddress: true,
      deliveryAddress: 'Av. Siempre Viva 742',
      deliveryDirections: 'Timbre 9',
    });
  });

  it('uses the saved address from the similarity prompt without saving a new row', async () => {
    const user = await renderReadyForm();
    const similarCustomer: CustomerRecord = {
      ...customers[0],
      addresses: [
        {
          id: 'a1',
          address: 'Av. Siempre Viva 742, Buenos Aires',
          directions: 'Portón verde',
          isDefault: true,
        },
      ],
    };
    searchCustomers = [similarCustomer];
    await user.type(screen.getByPlaceholderText('searchPlaceholder'), 'ana');
    await user.click(await screen.findByRole('option', { name: /Ana/ }));
    await user.click(screen.getByRole('radio', { name: 'delivery' }));
    const destination = await screen.findByRole('radiogroup', {
      name: 'deliveryDestination',
    });
    await user.click(within(destination).getByRole('radio', { name: /anotherAddress/ }));
    await user.type(await screen.findByLabelText(/^address(?!Directions)/), 'Av. Siempre Viva 742');
    await addItemWithProduct(user);
    await user.click(screen.getByRole('button', { name: 'submit' }));
    expect(await screen.findByText('similarAddressPrompt')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'useSavedAddress' }));
    await waitFor(() => expect(pushMock).toHaveBeenCalledWith('/dashboard/orders'));
    const call = (global.fetch as ReturnType<typeof vi.fn>).mock.calls.find(
      ([url]) => String(url) === '/api/dashboard/orders'
    ) as [string, RequestInit];
    expect(JSON.parse(String(call[1].body))).toMatchObject({
      savedAddressId: 'a1',
      saveAddress: false,
      deliveryAddress: null,
      deliveryDirections: null,
    });
  });

  it('reuses an exact normalized duplicate address without prompting', async () => {
    const user = await renderReadyForm();
    const similarCustomer: CustomerRecord = {
      ...customers[0],
      addresses: [
        {
          id: 'a1',
          address: 'Av. Siempre Viva 742, Buenos Aires',
          directions: 'Portón verde',
          isDefault: true,
        },
      ],
    };
    searchCustomers = [similarCustomer];
    await user.type(screen.getByPlaceholderText('searchPlaceholder'), 'ana');
    await user.click(await screen.findByRole('option', { name: /Ana/ }));
    await user.click(screen.getByRole('radio', { name: 'delivery' }));
    const destination = await screen.findByRole('radiogroup', {
      name: 'deliveryDestination',
    });
    await user.click(within(destination).getByRole('radio', { name: /anotherAddress/ }));
    await user.type(
      await screen.findByLabelText(/^address(?!Directions)/),
      'av. siempre viva 742, buenos aires'
    );
    await addItemWithProduct(user);
    await user.click(screen.getByRole('button', { name: 'submit' }));

    await waitFor(() => expect(pushMock).toHaveBeenCalledWith('/dashboard/orders'));
    expect(screen.queryByText('similarAddressPrompt')).not.toBeInTheDocument();
    const call = (global.fetch as ReturnType<typeof vi.fn>).mock.calls.find(
      ([url]) => String(url) === '/api/dashboard/orders'
    ) as [string, RequestInit];
    expect(JSON.parse(String(call[1].body))).toMatchObject({
      savedAddressId: null,
      saveAddress: true,
      deliveryAddress: 'av. siempre viva 742, buenos aires',
    });
  });

  it('links missing another-address field errors and focuses the address field', async () => {
    const user = await renderReadyForm();
    await selectExisting(user, 'ana');
    await user.click(screen.getByRole('radio', { name: 'delivery' }));
    const destination = await screen.findByRole('radiogroup', {
      name: 'deliveryDestination',
    });
    await user.click(within(destination).getByRole('radio', { name: /anotherAddress/ }));
    await user.click(screen.getByRole('button', { name: 'submit' }));
    expect(await screen.findByText('addressRequired')).toBeInTheDocument();
    const summary = document.getElementById('intake-error-summary');
    expect(summary).toHaveTextContent('address');
    if (!summary) throw new Error('expected intake error summary');
    await user.click(within(summary).getByRole('button', { name: 'address' }));
    await waitFor(() => expect(screen.getByLabelText(/^address(?!Directions)/)).toHaveFocus());
  });

  it('shows duplicate-phone recovery in place and can edit the phone', async () => {
    const user = await renderReadyForm();
    await createNewCustomer(user, 'Carla', '5491123456789');
    await addItemWithProduct(user);
    const baseFetch = global.fetch as unknown as (
      input: RequestInfo | URL,
      init?: RequestInit
    ) => Promise<unknown>;
    global.fetch = vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
      if (String(input) === '/api/dashboard/orders') {
        return jsonResponse(
          {
            error: {
              message: 'Phone number already belongs to an existing customer',
              details: { existingCustomerId: 'c1', customer: customers[0] },
            },
          },
          false
        );
      }
      return baseFetch(input, init);
    }) as unknown as typeof fetch;
    await user.click(screen.getByRole('button', { name: 'submit' }));

    const alert = await screen.findByText('duplicatePhone', { selector: 'p' });
    expect(alert.closest('[role="alert"]')).toHaveFocus();
    await user.click(screen.getByRole('button', { name: 'editPhone' }));
    await waitFor(() => expect(screen.getByLabelText(/^phone/)).toHaveFocus());
  });

  it('persists a draft per user, restores with time, and discards it', async () => {
    const first = render(<OrderIntakeForm products={productOptions} />);
    const user = userEvent.setup();
    await screen.findByPlaceholderText('searchPlaceholder');
    searchCustomers = [];
    await user.type(screen.getByPlaceholderText('searchPlaceholder'), 'Nueva');
    await user.click(await screen.findByRole('button', { name: 'createCustomerAction' }));
    const nameInput = screen.getByLabelText(/^name/);
    await user.clear(nameInput);
    await user.type(nameInput, 'Carla');
    const key = 'fastfood.intake.draft.v1.u-test';
    await waitFor(() => expect(sessionStorage.getItem(key)).toContain('Carla'));
    expect(JSON.parse(sessionStorage.getItem(key) ?? '{}').savedAt).toBeTruthy();

    first.unmount();
    render(<OrderIntakeForm products={productOptions} />);
    expect(await screen.findByText('draftRestored')).toBeInTheDocument();
    await waitFor(() => expect(screen.getByLabelText(/^name/)).toHaveValue('Carla'));
    await user.click(screen.getByRole('button', { name: 'discardDraft' }));
    expect(screen.queryByText('draftRestored')).not.toBeInTheDocument();
    expect(sessionStorage.getItem(key)).toBeNull();
    expect(toast).toHaveBeenCalledWith(expect.objectContaining({ description: 'draftDiscarded' }));
  });

  it('guards unload while a draft is dirty', async () => {
    const user = await renderReadyForm();
    await user.click(screen.getByRole('radio', { name: 'sourceWalkIn' }));
    await waitFor(() =>
      expect(sessionStorage.getItem('fastfood.intake.draft.v1.u-test')).not.toBeNull()
    );
    const unloadEvent = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(unloadEvent);
    expect(unloadEvent.defaultPrevented).toBe(true);
  });

  it('links item errors to the quick-add combobox', async () => {
    const user = await renderReadyForm();

    await user.click(screen.getByRole('button', { name: 'submit' }));

    await screen.findAllByText('itemsRequired');
    const combobox = screen.getByRole('combobox', { name: 'productSearchLabel' });
    expect(combobox).toHaveAttribute('aria-invalid', 'true');
    expect(combobox).toHaveAttribute('aria-describedby', 'intake-items-error');
  });

  it('keeps a restored edited delivery address when undo restores a discarded draft', async () => {
    const key = 'fastfood.intake.draft.v1.u-test';
    sessionStorage.setItem(
      key,
      JSON.stringify({
        values: {
          orderType: 'delivery',
          deliveryAddress: 'Otra calle 99',
          items: [{ productId: 1, quantity: 1 }],
          paymentStatus: 'unpaid',
        },
        customerMode: 'search',
        selectedCustomer: customers[0],
        savedAt: new Date().toISOString(),
      })
    );
    render(<OrderIntakeForm products={productOptions} />);
    const user = userEvent.setup();

    expect(await screen.findByText('draftRestored')).toBeInTheDocument();
    expect(await screen.findByLabelText(/^address(?!Directions)/)).toHaveValue('Otra calle 99');

    await user.click(screen.getByRole('button', { name: 'discardDraft' }));
    const toastCall = vi
      .mocked(toast)
      .mock.calls.find(([options]) => options?.description === 'draftDiscarded');
    expect(toastCall).toBeTruthy();
    const action = toastCall?.[0]?.action as unknown as ReactElement<{ onClick: () => void }>;
    act(() => action.props.onClick());

    await waitFor(() =>
      expect(screen.getByLabelText(/^address(?!Directions)/)).toHaveValue('Otra calle 99')
    );
  });

  it('focuses the catalog retry when items fail with an empty catalog', async () => {
    render(<OrderIntakeForm products={[]} />);
    const user = userEvent.setup();
    await screen.findByText('catalogEmpty');

    fireEvent.submit(document.querySelector('form') as HTMLFormElement);
    const summary = await waitFor(() => {
      const element = document.getElementById('intake-error-summary');
      if (!element) throw new Error('missing error summary');
      return element;
    });
    await user.click(within(summary).getByRole('button', { name: 'items' }));

    await waitFor(() => expect(screen.getByRole('button', { name: 'retry' })).toHaveFocus());
  });

  it('links row-level product errors to the quick-add combobox', async () => {
    const key = 'fastfood.intake.draft.v1.u-test';
    sessionStorage.setItem(
      key,
      JSON.stringify({
        values: {
          orderType: 'pickup',
          items: [{ productId: 0, quantity: 1 }],
          paymentStatus: 'unpaid',
        },
        customerMode: 'search',
        selectedCustomer: customers[0],
        savedAt: new Date().toISOString(),
      })
    );
    render(<OrderIntakeForm products={productOptions} />);
    const user = userEvent.setup();
    expect(await screen.findByText('draftRestored')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'submit' }));

    const combobox = screen.getByRole('combobox', { name: 'productSearchLabel' });
    await waitFor(() => expect(combobox).toHaveAttribute('aria-invalid', 'true'));
    expect(combobox).toHaveAttribute(
      'aria-describedby',
      expect.stringContaining('intake-item-product-error-0')
    );
  });

  it('shows an empty catalog message and retries', async () => {
    render(<OrderIntakeForm products={[]} />);
    const user = userEvent.setup();
    expect(await screen.findByText('catalogEmpty')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'retry' }));
    expect(refreshMock).toHaveBeenCalled();
  });

  it('shows character counters only near the limit', async () => {
    const user = await renderReadyForm();
    await createNewCustomer(user, 'Carla', '5491123456789');
    expect(screen.queryByText(/characterCount/)).not.toBeInTheDocument();
    const notes = screen.getByLabelText(/^customerDirections/);
    fireEvent.change(notes, { target: { value: 'x'.repeat(401) } });
    expect(screen.getByText(/characterCount/)).toBeInTheDocument();
  });

  it('restores a saved-address destination from the per-user draft', async () => {
    const key = 'fastfood.intake.draft.v1.u-test';
    sessionStorage.setItem(
      key,
      JSON.stringify({
        values: {
          orderType: 'delivery',
          savedAddressId: 'a1',
          deliveryNotes: 'Call from the gate',
          items: [{ productId: 1, quantity: 1 }],
          paymentStatus: 'unpaid',
        },
        customerMode: 'search',
        selectedCustomer: customers[0],
        savedAt: new Date().toISOString(),
      })
    );
    render(<OrderIntakeForm products={productOptions} />);
    const user = userEvent.setup();
    expect(await screen.findByText('draftRestored')).toBeInTheDocument();
    const destination = await screen.findByRole('radiogroup', {
      name: 'deliveryDestination',
    });
    expect(within(destination).getByRole('radio', { name: /Calle 1/ })).toBeChecked();
    expect(screen.getByLabelText(/^deliveryInstructions/)).toHaveValue('Call from the gate');
    await user.click(screen.getByRole('button', { name: 'submit' }));
    await waitFor(() => expect(pushMock).toHaveBeenCalled());
  });

  it('restores an unchecked one-off delivery destination from the per-user draft', async () => {
    const key = 'fastfood.intake.draft.v1.u-test';
    sessionStorage.setItem(
      key,
      JSON.stringify({
        values: {
          orderType: 'delivery',
          savedAddressId: '',
          saveAddress: false,
          deliveryAddress: 'Otra calle 77',
          deliveryDirections: 'Portón azul',
          deliveryNotes: 'Leave at door',
          items: [{ productId: 1, quantity: 1 }],
          paymentStatus: 'unpaid',
        },
        customerMode: 'search',
        selectedCustomer: customers[0],
        savedAt: new Date().toISOString(),
      })
    );
    render(<OrderIntakeForm products={productOptions} />);
    const user = userEvent.setup();
    expect(await screen.findByText('draftRestored')).toBeInTheDocument();
    const destination = await screen.findByRole('radiogroup', {
      name: 'deliveryDestination',
    });
    expect(within(destination).getByRole('radio', { name: /anotherAddress/ })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: /saveAddressToCustomer/ })).not.toBeChecked();
    expect(screen.getByLabelText(/^address(?!Directions)/)).toHaveValue('Otra calle 77');
    expect(screen.getByLabelText(/^addressDirections/)).toHaveValue('Portón azul');
    expect(screen.getByLabelText(/^deliveryInstructions/)).toHaveValue('Leave at door');
    await user.click(screen.getByRole('button', { name: 'submit' }));
    await waitFor(() => expect(pushMock).toHaveBeenCalled());
    const call = (global.fetch as ReturnType<typeof vi.fn>).mock.calls.find(
      ([url]) => String(url) === '/api/dashboard/orders'
    ) as [string, RequestInit];
    expect(JSON.parse(String(call[1].body))).toMatchObject({
      savedAddressId: null,
      saveAddress: false,
      deliveryAddress: 'Otra calle 77',
      deliveryDirections: 'Portón azul',
    });
  });
});
