import { fireEvent, render, screen, waitFor } from '@testing-library/react';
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

vi.mock('@/modules/core/hooks/use-toast', () => ({
  toast: vi.fn(),
}));

import { toast } from '@/modules/core/hooks/use-toast';
import OrderIntakeForm from '@/modules/dashboard/components/order-intake-form';

const customers = [
  {
    id: 'c1',
    name: 'Ana',
    phoneNumber: '5491123456789',
    address: 'Calle 1',
    notes: 'Portón verde',
  },
  {
    id: 'c2',
    name: 'Beto',
    phoneNumber: null,
    address: null,
    notes: null,
  },
];

let searchCustomers: typeof customers = [];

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
  paymentMethod: 'cash',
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
  await waitFor(() => expect(screen.getByRole('button', { name: 'addItem' })).toBeEnabled());
  const user = userEvent.setup();
  return user;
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
  const nameInput = screen.getByLabelText('name');
  await user.clear(nameInput);
  await user.type(nameInput, name);
  if (phone) {
    await user.type(screen.getByLabelText('phone'), phone);
  }
}

async function addItemWithProduct(user: ReturnType<typeof userEvent.setup>) {
  await user.click(await screen.findByRole('button', { name: 'addItem' }));
  const selects = screen.getAllByRole('combobox');
  await user.selectOptions(selects[selects.length - 1], '1');
}

beforeEach(() => {
  vi.clearAllMocks();
  sessionStorage.clear();
  searchCustomers = [];
  setupFetch();
});

describe('OrderIntakeForm', () => {
  it('blocks submission without a customer and without items', async () => {
    const user = await renderReadyForm();

    await user.click(screen.getByRole('button', { name: 'submit' }));

    expect(await screen.findAllByText('customerRequired')).not.toHaveLength(0);
    expect(await screen.findAllByText('itemsRequired')).not.toHaveLength(0);
    expect(pushMock).not.toHaveBeenCalled();
  });

  it('renders the item product picker with the shared select primitive', async () => {
    const user = await renderReadyForm();
    await addItemWithProduct(user);

    const itemSelect = screen.getAllByRole('combobox').at(-1);
    expect(itemSelect).toHaveAttribute('data-slot', 'select');
    expect(itemSelect).toHaveClass('flex-1');
  });

  it('shows customer contact details in search results', async () => {
    const user = await renderReadyForm();
    searchCustomers = customers;

    await user.type(screen.getByPlaceholderText('searchPlaceholder'), 'ana');

    expect(await screen.findByText('Calle 1')).toBeInTheDocument();
    const searchCall = (global.fetch as ReturnType<typeof vi.fn>).mock.calls.find(([url]) =>
      String(url).startsWith('/api/customers/search')
    );
    expect(searchCall?.[1]).toMatchObject({
      method: 'POST',
      body: JSON.stringify({ query: 'ana' }),
    });
    expect(screen.getByText(/Portón verde/)).toBeInTheDocument();
    expect(screen.getByText('5491123456789')).toBeInTheDocument();
  });

  it('selects a customer from the results and submits its id', async () => {
    const user = await renderReadyForm();
    await selectExisting(user, 'ana');
    await addItemWithProduct(user);
    await user.click(screen.getByRole('button', { name: 'submit' }));

    await waitFor(() => expect(pushMock).toHaveBeenCalledWith('/dashboard/orders'));

    const call = (global.fetch as ReturnType<typeof vi.fn>).mock.calls.find(
      ([url]) => String(url) === '/api/dashboard/orders'
    ) as [string, RequestInit];
    const body = JSON.parse(String(call[1].body));
    expect(body.customerId).toBe('c1');
    expect(body.customer).toBeUndefined();
    expect(body.items).toHaveLength(1);
    expect(call[1].headers).toMatchObject({ 'x-csrf-token': 'token' });
  });

  it('selects the customer immediately on an exact phone match', async () => {
    const user = await renderReadyForm();
    searchCustomers = customers;

    await user.type(screen.getByPlaceholderText('searchPlaceholder'), '5491123456789');

    expect(await screen.findByText(/selectedLabel/)).toBeInTheDocument();
    expect(screen.getByText('Ana')).toBeInTheDocument();
  });

  it('supports keyboard selection in the customer combobox', async () => {
    const user = await renderReadyForm();
    searchCustomers = customers;
    await user.type(screen.getByPlaceholderText('searchPlaceholder'), 'an');
    await screen.findByText('5491123456789');
    await user.keyboard('{ArrowDown}{Enter}');
    expect(await screen.findByText(/selectedLabel/)).toBeInTheDocument();
    expect(screen.getByText('Ana')).toBeInTheDocument();
  });

  it('clears a cached search selection before offering the create action again', async () => {
    await renderReadyForm();
    searchCustomers = customers;
    const searchInput = screen.getByPlaceholderText('searchPlaceholder');

    fireEvent.change(searchInput, { target: { value: 'ana' } });
    await screen.findByRole('option', { name: /Ana/ });

    fireEvent.change(searchInput, { target: { value: 'an' } });
    fireEvent.change(searchInput, { target: { value: 'ana' } });
    expect(screen.getByRole('option', { name: /Ana/ })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('option', { name: /Ana/ }));
    expect(await screen.findByText(/selectedLabel/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'change' }));
    expect(await screen.findByRole('button', { name: 'createCustomerAction' })).toBeInTheDocument();
  });

  it('offers create customer alongside matching results', async () => {
    const user = await renderReadyForm();
    searchCustomers = customers;
    await user.type(screen.getByPlaceholderText('searchPlaceholder'), 'ana');

    expect(await screen.findByText('5491123456789')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'createCustomerAction' })).toBeInTheDocument();
  });

  it('previews estimated totals in integer cents without float drift', async () => {
    const user = await renderReadyForm([{ id: 1, name: 'Candy', price: '0.10' }]);
    await addItemWithProduct(user);
    const quantity = screen.getByLabelText('quantity 1');
    await user.clear(quantity);
    await user.type(quantity, '3');

    expect((await screen.findAllByText('$0.30')).length).toBeGreaterThan(0);
  });

  it('keeps preview totals tolerant of out-of-range draft quantities', async () => {
    const user = await renderReadyForm();
    await addItemWithProduct(user);
    const quantity = screen.getByLabelText('quantity 1');
    fireEvent.change(quantity, { target: { value: '1e16' } });

    expect((await screen.findAllByText('$0.00')).length).toBeGreaterThan(0);
  });

  it('keeps preview totals tolerant of large valid catalog prices', async () => {
    const user = await renderReadyForm([{ id: 1, name: 'Vault', price: '99999999.99' }]);
    await addItemWithProduct(user);
    const quantity = screen.getByLabelText('quantity 1');
    await user.clear(quantity);
    await user.type(quantity, '2');

    expect((await screen.findAllByText('$199,999,999.98')).length).toBeGreaterThan(0);
  });

  it('requires choosing a product for a newly added row', async () => {
    const user = await renderReadyForm();
    await selectExisting(user, 'ana');
    await user.click(await screen.findByRole('button', { name: 'addItem' }));
    await user.click(screen.getByRole('button', { name: 'submit' }));

    expect(await screen.findAllByText('itemPlaceholder')).not.toHaveLength(0);
    expect(pushMock).not.toHaveBeenCalled();
  });

  it('requires an explicit create action when there are no matches', async () => {
    const user = await renderReadyForm();
    searchCustomers = [];
    await user.type(screen.getByPlaceholderText('searchPlaceholder'), 'Nueva');

    const createButton = await screen.findByRole('button', { name: 'createCustomerAction' });
    expect(createButton).toBeInTheDocument();
    await user.click(createButton);
    expect(screen.getByLabelText('name')).toBeInTheDocument();
    expect(screen.getByLabelText('customerAddress')).toBeInTheDocument();
    expect(screen.getByLabelText('customerNotes')).toBeInTheDocument();
  });

  it('submits an explicit new customer payload and redirects on success', async () => {
    const user = await renderReadyForm();
    await createNewCustomer(user, 'Carla', '5491123456789');
    await addItemWithProduct(user);
    await user.click(screen.getByRole('button', { name: 'submit' }));

    await waitFor(() => expect(pushMock).toHaveBeenCalledWith('/dashboard/orders'));

    const call = (global.fetch as ReturnType<typeof vi.fn>).mock.calls.find(
      ([url]) => String(url) === '/api/dashboard/orders'
    ) as [string, RequestInit];
    const body = JSON.parse(String(call[1].body));
    expect(body.customerId).toBeUndefined();
    expect(body.customer).toEqual({
      name: 'Carla',
      phoneNumber: '5491123456789',
      address: null,
      notes: null,
    });
    expect(toast).toHaveBeenCalledWith({ description: 'successToast' });
  });

  it('shows a destructive toast with server detail when order creation fails', async () => {
    const user = await renderReadyForm();
    await selectExisting(user, 'ana');
    await addItemWithProduct(user);
    const baseFetch = global.fetch as unknown as (
      input: RequestInfo | URL,
      init?: RequestInit
    ) => Promise<unknown>;
    global.fetch = vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
      if (String(input) === '/api/dashboard/orders') {
        return jsonResponse({ error: { message: 'Server says no' } }, false);
      }
      return baseFetch(input, init);
    }) as unknown as typeof fetch;
    await user.click(screen.getByRole('button', { name: 'submit' }));

    await waitFor(() =>
      expect(toast).toHaveBeenCalledWith({
        variant: 'destructive',
        title: 'createFailed',
        description: 'Server says no',
      })
    );
  });

  it('requires a phone for phone/text orders and deliveries', async () => {
    const user = await renderReadyForm();
    await createNewCustomer(user, 'Carla', '');
    await addItemWithProduct(user);
    await user.click(screen.getByRole('button', { name: 'submit' }));

    expect(await screen.findByText('phoneRequired')).toBeInTheDocument();
    expect(pushMock).not.toHaveBeenCalled();
  });

  it('allows a walk-in pickup for a new phone-less customer', async () => {
    const user = await renderReadyForm();
    await createNewCustomer(user, 'Carla', '');
    await user.click(screen.getByRole('radio', { name: 'sourceWalkIn' }));
    await addItemWithProduct(user);
    await user.click(screen.getByRole('button', { name: 'submit' }));

    await waitFor(() => expect(pushMock).toHaveBeenCalledWith('/dashboard/orders'));
  });

  it('prefills the delivery address from the selected customer without updating the customer', async () => {
    const user = await renderReadyForm();
    await selectExisting(user, 'ana');
    await user.click(screen.getByRole('radio', { name: 'delivery' }));

    const addressInput = await screen.findByLabelText('address');
    expect(addressInput).toHaveValue('Calle 1');

    await user.clear(addressInput);
    await user.type(addressInput, 'Otra calle 999');
    await addItemWithProduct(user);
    await user.click(screen.getByRole('button', { name: 'submit' }));

    await waitFor(() => expect(pushMock).toHaveBeenCalledWith('/dashboard/orders'));
    const calls = (global.fetch as ReturnType<typeof vi.fn>).mock.calls;
    const orderCall = calls.find(([url]) => String(url) === '/api/dashboard/orders') as [
      string,
      RequestInit,
    ];
    const body = JSON.parse(String(orderCall[1].body));
    expect(body.customerId).toBe('c1');
    expect(body.deliveryAddress).toBe('Otra calle 999');
    expect(calls.some(([url]) => String(url).startsWith('/api/customers/c1'))).toBe(false);
  });

  it('submits a delivery fee for delivery orders', async () => {
    const user = await renderReadyForm();
    await selectExisting(user, 'ana');
    await user.click(screen.getByRole('radio', { name: 'delivery' }));
    await user.type(await screen.findByLabelText('deliveryFee'), '3.50');
    await addItemWithProduct(user);
    await user.click(screen.getByRole('button', { name: 'submit' }));

    await waitFor(() => expect(pushMock).toHaveBeenCalledWith('/dashboard/orders'));
    const call = (global.fetch as ReturnType<typeof vi.fn>).mock.calls.find(
      ([url]) => String(url) === '/api/dashboard/orders'
    ) as [string, RequestInit];
    const body = JSON.parse(String(call[1].body));
    expect(body.deliveryFee).toBe('3.50');
  });

  it('sends a null delivery fee when left blank and rejects invalid amounts', async () => {
    const user = await renderReadyForm();
    await selectExisting(user, 'ana');
    await user.click(screen.getByRole('radio', { name: 'delivery' }));
    await addItemWithProduct(user);
    const feeInput = await screen.findByLabelText('deliveryFee');
    await user.type(feeInput, '3.555');
    await user.click(screen.getByRole('button', { name: 'submit' }));
    expect(await screen.findByText('deliveryFeeInvalid')).toBeInTheDocument();
    expect(pushMock).not.toHaveBeenCalled();

    await user.clear(feeInput);
    await user.click(screen.getByRole('button', { name: 'submit' }));
    await waitFor(() => expect(pushMock).toHaveBeenCalledWith('/dashboard/orders'));
    const call = (global.fetch as ReturnType<typeof vi.fn>).mock.calls.find(
      ([url]) => String(url) === '/api/dashboard/orders'
    ) as [string, RequestInit];
    expect(JSON.parse(String(call[1].body)).deliveryFee).toBeNull();
  });

  it('requires an address for delivery orders', async () => {
    const user = await renderReadyForm();
    await createNewCustomer(user, 'Carla', '5491123456789');
    await addItemWithProduct(user);
    await user.click(screen.getByRole('radio', { name: 'delivery' }));
    await user.click(screen.getByRole('button', { name: 'submit' }));

    expect(await screen.findByText('addressRequired')).toBeInTheDocument();
    expect(pushMock).not.toHaveBeenCalled();
  });

  it('blocks a phone-less selected customer for phone or delivery orders', async () => {
    const user = await renderReadyForm();
    await selectExisting(user, 'beto');

    expect(await screen.findByText('phoneRequired')).toBeInTheDocument();
    await addItemWithProduct(user);
    await user.click(screen.getByRole('button', { name: 'submit' }));

    await waitFor(() => expect(pushMock).not.toHaveBeenCalled());
  });

  it('seeds create-mode fields from the search query text or phone digits', async () => {
    const user = await renderReadyForm();
    searchCustomers = [];
    await user.type(screen.getByPlaceholderText('searchPlaceholder'), 'Nueva');
    await user.click(await screen.findByRole('button', { name: 'createCustomerAction' }));
    expect(screen.getByLabelText('name')).toHaveValue('Nueva');

    await user.click(screen.getByRole('button', { name: 'backToSearch' }));
    const searchInput = await screen.findByPlaceholderText('searchPlaceholder');
    expect(searchInput).toHaveValue('');
    await user.type(searchInput, '+54 9 11 5555-0100');
    await user.click(await screen.findByRole('button', { name: 'createCustomerAction' }));

    expect(screen.getByLabelText('phone')).toHaveValue('+54 9 11 5555-0100');
    expect(screen.getByLabelText('name')).toHaveValue('');
  });

  it('clears new customer fields when returning to search', async () => {
    const user = await renderReadyForm();
    searchCustomers = [];
    await user.type(screen.getByPlaceholderText('searchPlaceholder'), 'Nueva');
    await user.click(await screen.findByRole('button', { name: 'createCustomerAction' }));
    await user.type(screen.getByLabelText('name'), ' extra');
    await user.type(screen.getByLabelText('phone'), '5491123456789');
    await user.type(screen.getByLabelText('customerAddress'), 'Calle 9');

    await user.click(screen.getByRole('button', { name: 'backToSearch' }));
    const searchInput = await screen.findByPlaceholderText('searchPlaceholder');
    await waitFor(() => expect(searchInput).toHaveFocus());

    await user.click(await screen.findByRole('button', { name: 'createCustomerAction' }));
    expect(screen.getByLabelText('name')).toHaveValue('');
    expect(screen.getByLabelText('phone')).toHaveValue('');
    expect(screen.getByLabelText('customerAddress')).toHaveValue('');
  });

  it('prefills delivery address when selecting a customer while delivery is active', async () => {
    const user = await renderReadyForm();
    await user.click(screen.getByRole('radio', { name: 'delivery' }));
    await selectExisting(user, 'ana');

    await waitFor(() => expect(screen.getByLabelText('address')).toHaveValue('Calle 1'));
  });

  it('allows a walk-in pickup for a phone-less selected customer', async () => {
    const user = await renderReadyForm();
    await selectExisting(user, 'beto');

    expect(await screen.findByText('phoneRequired')).toBeInTheDocument();
    await user.click(screen.getByRole('radio', { name: 'sourceWalkIn' }));
    await waitFor(() => expect(screen.queryByText('phoneRequired')).not.toBeInTheDocument());
    await addItemWithProduct(user);
    await user.click(screen.getByRole('button', { name: 'submit' }));

    await waitFor(() => expect(pushMock).toHaveBeenCalledWith('/dashboard/orders'));
  });

  it('blocks invalid row quantities with a row error, aria wiring, count, and focus', async () => {
    const user = await renderReadyForm();
    await selectExisting(user, 'ana');
    await addItemWithProduct(user);
    const quantity = screen.getByLabelText('quantity 1');
    const submit = screen.getByRole('button', { name: 'submit' });

    for (const invalid of ['0', '100', '1.5', '']) {
      fireEvent.change(quantity, { target: { value: invalid } });
      await user.click(submit);

      expect(await screen.findByText('quantityInvalid')).toBeInTheDocument();
      expect(quantity).toHaveAttribute('aria-invalid', 'true');
      expect(quantity).toHaveAttribute('aria-describedby', 'intake-item-quantity-0-error');
      expect(screen.getByText('validationErrorCount')).toBeInTheDocument();
      await waitFor(() => expect(quantity).toHaveFocus());
      expect(pushMock).not.toHaveBeenCalled();
      fireEvent.change(quantity, { target: { value: '1' } });
    }
  });

  it('keeps item rows and the mobile summary constrained without overflow', async () => {
    const user = await renderReadyForm();
    await addItemWithProduct(user);

    const row = screen.getByLabelText('quantity 1').closest('li');
    expect(row).toHaveClass('min-w-0');
    expect(screen.getAllByRole('combobox').at(-1)).toHaveClass('min-w-0');
    expect(screen.getByLabelText('quantity 1').closest('.grid')).toHaveClass('grid');
    const stickySummary = screen.getByRole('button', { name: 'submit' }).parentElement;
    expect(stickySummary).toHaveClass('sticky', 'bottom-0', 'bg-card');
    expect(stickySummary?.className).not.toContain('bg-card/95');
    expect(screen.getAllByRole('combobox').at(-1)?.closest('fieldset')).toHaveClass('min-w-0');
  });

  it('selects the first search result on Enter without submitting the form', async () => {
    const user = await renderReadyForm();
    searchCustomers = customers;
    const searchBox = screen.getByPlaceholderText('searchPlaceholder');
    await user.type(searchBox, 'ana');
    await screen.findByRole('option', { name: /Ana/ });

    await user.keyboard('{Enter}');

    expect(await screen.findByText(/selectedLabel/)).toBeInTheDocument();
    expect(screen.getByText('Ana')).toBeInTheDocument();
    expect(pushMock).not.toHaveBeenCalled();
    expect(
      (global.fetch as ReturnType<typeof vi.fn>).mock.calls.some(
        ([url]) => String(url) === '/api/dashboard/orders'
      )
    ).toBe(false);
  });

  it('associates customer and item validation errors and clears search errors on typing', async () => {
    const user = await renderReadyForm();
    const submit = screen.getByRole('button', { name: 'submit' });
    await user.click(submit);

    const combobox = screen.getByRole('combobox', { name: 'searchPlaceholder' });
    expect(await screen.findByText('customerRequired')).toBeInTheDocument();
    expect(combobox).toHaveAttribute('aria-invalid', 'true');
    expect(combobox).toHaveAttribute('aria-describedby', 'intake-customer-error');
    expect(screen.getAllByText('itemsRequired')).toHaveLength(1);
    expect(screen.getByText('validationErrorCount')).toBeInTheDocument();
    await waitFor(() => expect(combobox).toHaveFocus());

    await user.type(combobox, 'an');
    expect(combobox).toHaveAttribute('aria-invalid', 'false');
    expect(combobox).not.toHaveAttribute('aria-describedby');
    expect(screen.queryByText('customerRequired')).not.toBeInTheDocument();
  });

  it('offers a clear path to create a new customer when the selected one has no phone', async () => {
    const user = await renderReadyForm();
    await selectExisting(user, 'beto');

    expect(await screen.findByRole('alert')).toHaveTextContent('phoneRequired');
    await user.click(screen.getByRole('button', { name: 'createWithPhoneAction' }));

    expect(screen.getByLabelText('name')).toHaveValue('Beto');
    expect(screen.getByLabelText('phone')).toHaveFocus();
  });

  it('shows the conditional phone requirement before submit', async () => {
    const user = await renderReadyForm();
    searchCustomers = [];
    await user.type(screen.getByPlaceholderText('searchPlaceholder'), 'Nueva');
    await user.click(await screen.findByRole('button', { name: 'createCustomerAction' }));

    expect(screen.getByText('phoneRequiredHint')).toBeInTheDocument();
    await user.click(screen.getByRole('radio', { name: 'sourceWalkIn' }));
    expect(await screen.findByText('phoneOptional')).toBeInTheDocument();
  });

  it('uses an Order type legend and textareas for address and notes', async () => {
    const user = await renderReadyForm();
    await user.click(screen.getByRole('radio', { name: 'delivery' }));

    expect(screen.getByRole('group', { name: 'orderType' })).toBeInTheDocument();
    expect(screen.getByLabelText('address').tagName).toBe('TEXTAREA');
    expect(screen.getByLabelText('notes (optional)').tagName).toBe('TEXTAREA');
    expect(screen.getByRole('radio', { name: 'pickup' }).closest('label')).toHaveClass('min-h-11');
  });

  it('filters the product picker when the catalog is long', async () => {
    const manyProducts = Array.from({ length: 7 }, (_, index) => ({
      id: index + 1,
      name: index === 0 ? 'Burger' : `Product ${index + 1}`,
      price: '10.00',
    }));
    const user = await renderReadyForm(manyProducts);
    await user.click(screen.getByRole('button', { name: 'addItem' }));

    const filter = screen.getByLabelText('productSearchLabel');
    await user.type(filter, 'burg');
    const itemSelect = screen.getAllByRole('combobox').at(-1);
    expect(itemSelect?.querySelectorAll('option')).toHaveLength(2);
    await user.clear(filter);
    await user.type(filter, 'nothing');
    expect(screen.getByText('productsFilterEmpty')).toBeInTheDocument();
  });

  it('shows an empty catalog message distinct from a failure and retries', async () => {
    render(<OrderIntakeForm products={[]} />);
    const user = userEvent.setup();

    expect(await screen.findByText('catalogEmpty')).toBeInTheDocument();
    expect(screen.queryByText('productsLoadFailed')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'retry' }));
    expect(refreshMock).toHaveBeenCalled();
  });

  it('offers to use the existing customer on a duplicate phone conflict', async () => {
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

    expect(await screen.findByText('duplicatePhone', { selector: 'p' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'duplicatePhoneAction' }));
    expect(await screen.findByText(/selectedLabel/)).toBeInTheDocument();
    expect(screen.getByText('Ana')).toBeInTheDocument();
  });

  it('persists a draft in sessionStorage and lets the user discard it', async () => {
    const first = render(<OrderIntakeForm products={productOptions} />);
    const user = userEvent.setup();
    await screen.findByPlaceholderText('searchPlaceholder');
    searchCustomers = [];
    await user.type(screen.getByPlaceholderText('searchPlaceholder'), 'Nueva');
    await user.click(await screen.findByRole('button', { name: 'createCustomerAction' }));
    const nameInput = screen.getByLabelText('name');
    await user.clear(nameInput);
    await user.type(nameInput, 'Carla');
    await waitFor(() =>
      expect(sessionStorage.getItem('fastfood.intake.draft.v1')).toContain('Carla')
    );

    first.unmount();
    render(<OrderIntakeForm products={productOptions} />);

    expect(await screen.findByText('draftRestored')).toBeInTheDocument();
    await waitFor(() => expect(screen.getByLabelText('name')).toHaveValue('Carla'));
    await user.click(screen.getByRole('button', { name: 'discardDraft' }));

    expect(screen.queryByText('draftRestored')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('name')).not.toBeInTheDocument();
    expect(sessionStorage.getItem('fastfood.intake.draft.v1')).toBeNull();
  });

  it('guards unload while the draft is dirty', async () => {
    const user = await renderReadyForm();
    searchCustomers = [];
    await user.type(screen.getByPlaceholderText('searchPlaceholder'), 'Nueva');
    await user.click(await screen.findByRole('button', { name: 'createCustomerAction' }));
    await waitFor(() => expect(sessionStorage.getItem('fastfood.intake.draft.v1')).not.toBeNull());

    const unloadEvent = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(unloadEvent);
    expect(unloadEvent.defaultPrevented).toBe(true);
  });

  it('persists option-only changes as a dirty draft', async () => {
    const user = await renderReadyForm();
    await user.click(screen.getByRole('radio', { name: 'sourceWalkIn' }));

    await waitFor(() => expect(sessionStorage.getItem('fastfood.intake.draft.v1')).not.toBeNull());
    const unloadEvent = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(unloadEvent);
    expect(unloadEvent.defaultPrevented).toBe(true);
  });
});
