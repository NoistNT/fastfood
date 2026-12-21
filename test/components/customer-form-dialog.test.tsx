import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}));

vi.mock('@/modules/core/hooks/use-toast', () => ({
  toast: vi.fn(),
}));

import { CustomerFormDialog } from '@/modules/dashboard/components/customer-form-dialog';
import { toast } from '@/modules/core/hooks/use-toast';

function jsonResponse(payload: unknown, ok = true) {
  return Promise.resolve({
    ok,
    json: () => Promise.resolve(payload),
  });
}

const existingCustomer = {
  id: 'c1',
  name: 'Ana',
  phoneNumber: '5491111111111',
  addresses: [
    {
      id: 'a1',
      address: 'Av. Siempre Viva 742, Buenos Aires',
      directions: 'Portón verde',
      isDefault: true,
    },
  ],
};

function mutationCall() {
  return (global.fetch as ReturnType<typeof vi.fn>).mock.calls.find(
    ([url]) => !String(url).includes('/api/csrf')
  ) as [string, RequestInit] | undefined;
}

describe('CustomerFormDialog', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('ignores dismissals while a submission is pending and saves saved addresses', async () => {
    const user = userEvent.setup();
    let resolveSubmit!: (value: unknown) => void;
    global.fetch = vi.fn((input: RequestInfo | URL) => {
      if (String(input) === '/api/csrf') {
        return jsonResponse({ success: true, data: { csrf_token: 'token' } });
      }
      return new Promise((resolve) => {
        resolveSubmit = resolve;
      });
    }) as never;
    const onOpenChange = vi.fn();
    const onSuccess = vi.fn();

    render(
      <CustomerFormDialog
        open
        onOpenChange={onOpenChange}
        customer={null}
        onSuccess={onSuccess}
      />
    );

    await user.type(await screen.findByLabelText(/^fullName/), 'Ana');
    expect(screen.getByLabelText(/phone/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'addAddress' }));
    await user.type(screen.getByLabelText(/^address/), 'Calle 1');
    await user.type(screen.getByLabelText(/^directions/), 'Portón verde');
    await user.click(screen.getByRole('button', { name: 'save' }));
    await waitFor(() => expect(global.fetch).toHaveBeenCalled());

    fireEvent.keyDown(document, { key: 'Escape', code: 'Escape' });
    expect(onOpenChange).not.toHaveBeenCalled();

    resolveSubmit(jsonResponse({ success: true, data: { customer: { id: 'c1' } } }));
    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
    expect(onSuccess).toHaveBeenCalled();
    const mutationCallData = mutationCall();
    expect(mutationCallData?.[0]).toBe('/api/customers');
    const body = JSON.parse(String(mutationCallData?.[1].body));
    expect(body).toMatchObject({
      name: 'Ana',
      addresses: [
        {
          address: 'Calle 1',
          directions: 'Portón verde',
          isDefault: true,
        },
      ],
    });
    expect(mutationCallData?.[1].headers).toMatchObject({ 'x-csrf-token': 'token' });
  });

  it('shows the existing customer offer when the phone is already taken', async () => {
    const user = userEvent.setup();
    const existing = {
      id: 'c-existing',
      name: 'Ana Real',
      phoneNumber: '5491111111111',
      addresses: [],
    };
    global.fetch = vi.fn((input: RequestInfo | URL) => {
      if (String(input) === '/api/csrf') {
        return jsonResponse({ success: true, data: { csrf_token: 'token' } });
      }
      return jsonResponse(
        {
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Phone number already belongs to an existing customer',
            details: { existingCustomerId: existing.id, customer: existing },
          },
        },
        false
      );
    }) as never;
    const onOpenChange = vi.fn();
    const onOpenExisting = vi.fn();

    render(
      <CustomerFormDialog
        open
        onOpenChange={onOpenChange}
        customer={null}
        onSuccess={vi.fn()}
        onOpenExisting={onOpenExisting}
      />
    );

    await user.type(await screen.findByLabelText(/^fullName/), 'Ana');
    await user.type(screen.getByLabelText(/phone/), '5491111111111');
    await user.click(screen.getByRole('button', { name: 'save' }));

    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(screen.getByText('duplicatePhone')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'openExisting' }));

    expect(onOpenExisting).toHaveBeenCalledWith(existing);
    expect(onOpenChange).not.toHaveBeenCalledWith(false);
  });

  it('keeps the dialog open and toasts a generic save failure', async () => {
    const user = userEvent.setup();
    global.fetch = vi.fn((input: RequestInfo | URL) => {
      if (String(input) === '/api/csrf') {
        return jsonResponse({ success: true, data: { csrf_token: 'token' } });
      }
      return jsonResponse({ error: { message: 'Nope' } }, false);
    }) as never;
    const onOpenChange = vi.fn();
    const onSuccess = vi.fn();

    render(
      <CustomerFormDialog
        open
        onOpenChange={onOpenChange}
        customer={null}
        onSuccess={onSuccess}
      />
    );

    await user.type(await screen.findByLabelText(/^fullName/), 'Ana');
    await user.click(screen.getByRole('button', { name: 'save' }));

    await waitFor(() =>
      expect(toast).toHaveBeenCalledWith({
        title: 'saveFailed',
        description: 'Nope',
        variant: 'destructive',
      })
    );
    expect(onOpenChange).not.toHaveBeenCalled();
    expect(onSuccess).not.toHaveBeenCalled();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'save' })).toBeEnabled();
  });

  it('rejects whitespace-only names and reports localized max-length errors', async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn();
    global.fetch = fetchMock as never;
    render(
      <CustomerFormDialog
        open
        onOpenChange={vi.fn()}
        customer={null}
        onSuccess={vi.fn()}
      />
    );

    await user.type(await screen.findByLabelText(/^fullName/), '   ');
    await user.click(screen.getByRole('button', { name: 'save' }));
    expect(await screen.findByText('nameRequired')).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText(/^fullName/), {
      target: { value: 'a'.repeat(121) },
    });
    await user.click(screen.getByRole('button', { name: 'save' }));
    expect(await screen.findByText('nameTooLong')).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: 'addAddress' }));
    fireEvent.change(screen.getByLabelText(/^address/), {
      target: { value: 'b'.repeat(501) },
    });
    await user.click(screen.getByRole('button', { name: 'save' }));
    expect(await screen.findByText('addressTooLong')).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('offers a merge action for an edited customer with a duplicate phone', async () => {
    const user = userEvent.setup();
    const existing = {
      id: 'c-existing',
      name: 'Ana Real',
      phoneNumber: '5491111111111',
      addresses: [],
    };
    const customer = {
      id: 'c-edit',
      name: 'Ana Draft',
      phoneNumber: '5491100000000',
      addresses: [],
    };
    global.fetch = vi.fn((input: RequestInfo | URL) => {
      if (String(input) === '/api/csrf') {
        return jsonResponse({ success: true, data: { csrf_token: 'token' } });
      }
      return jsonResponse(
        {
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Phone number already belongs to an existing customer',
            details: { existingCustomerId: existing.id, customer: existing },
          },
        },
        false
      );
    }) as never;
    const onMerge = vi.fn();

    render(
      <CustomerFormDialog
        open
        onOpenChange={vi.fn()}
        customer={customer}
        onSuccess={vi.fn()}
        onMerge={onMerge}
      />
    );

    await user.clear(await screen.findByLabelText(/phone/));
    await user.type(screen.getByLabelText(/phone/), '5491111111111');
    await user.click(screen.getByRole('button', { name: 'save' }));

    await user.click(await screen.findByRole('button', { name: 'mergeFromForm' }));
    expect(onMerge).toHaveBeenCalledWith(customer);
  });

  it('edits, sets usual, removes, and adds saved addresses in the payload', async () => {
    const user = userEvent.setup();
    const customer = {
      id: 'c1',
      name: 'Ana',
      phoneNumber: '5491111111111',
      addresses: [
        {
          id: '550e8400-e29b-41d4-a716-446655440001',
          address: 'Calle 1',
          directions: 'Portón verde',
          isDefault: true,
        },
        {
          id: '550e8400-e29b-41d4-a716-446655440002',
          address: 'Calle 2',
          directions: '',
          isDefault: false,
        },
      ],
    };
    global.fetch = vi.fn((input: RequestInfo | URL) => {
      if (String(input) === '/api/csrf') {
        return jsonResponse({ success: true, data: { csrf_token: 'token' } });
      }
      return jsonResponse({ success: true, data: { customer } });
    }) as never;

    render(
      <CustomerFormDialog
        open
        onOpenChange={vi.fn()}
        customer={customer}
        onSuccess={vi.fn()}
      />
    );

    expect((await screen.findAllByLabelText(/^address/))[0]).toHaveValue('Calle 1');
    expect(screen.getByText('usual')).toBeInTheDocument();
    const directionsInputs = screen.getAllByLabelText(/^directions/);
    expect(directionsInputs[0]).toHaveValue('Portón verde');

    await user.click(screen.getAllByRole('button', { name: 'setAsUsual' })[0]);
    await user.click(screen.getAllByRole('button', { name: 'removeAddress' })[0]);
    await user.click(screen.getByRole('button', { name: 'addAddress' }));
    const addressInputs = screen.getAllByLabelText(/^address/);
    await user.type(addressInputs[addressInputs.length - 1], 'Calle 3');
    const directionInputs = screen.getAllByLabelText(/^directions/);
    await user.type(directionInputs[directionInputs.length - 1], 'Timbre 4');
    await user.click(screen.getByRole('button', { name: 'save' }));

    await waitFor(() => expect(mutationCall()).toBeDefined());
    const body = JSON.parse(String(mutationCall()?.[1].body));
    expect(body.addresses).toEqual([
      {
        id: '550e8400-e29b-41d4-a716-446655440002',
        address: 'Calle 2',
        directions: '',
        isDefault: true,
      },
      {
        address: 'Calle 3',
        directions: 'Timbre 4',
        isDefault: false,
      },
    ]);
  });

  it('prompts on a similar address and saves it separately when chosen', async () => {
    const user = userEvent.setup();
    global.fetch = vi.fn((input: RequestInfo | URL) => {
      if (String(input) === '/api/csrf') {
        return jsonResponse({ success: true, data: { csrf_token: 'token' } });
      }
      return jsonResponse({ success: true, data: { customer: existingCustomer } });
    }) as never;
    const onOpenChange = vi.fn();

    render(
      <CustomerFormDialog
        open
        onOpenChange={onOpenChange}
        customer={existingCustomer}
        onSuccess={vi.fn()}
      />
    );

    await user.click(await screen.findByRole('button', { name: 'addAddress' }));
    const addressInputs = screen.getAllByLabelText(/^address/);
    await user.type(addressInputs[addressInputs.length - 1], 'Av. Siempre Viva 742');
    await user.click(screen.getByRole('button', { name: 'save' }));

    expect(await screen.findByText('similarAddressPrompt')).toBeInTheDocument();
    expect(mutationCall()).toBeUndefined();

    await user.click(screen.getByRole('button', { name: 'saveAsSeparate' }));
    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
    const body = JSON.parse(String(mutationCall()?.[1].body));
    expect(body.addresses).toEqual([
      {
        id: 'a1',
        address: 'Av. Siempre Viva 742, Buenos Aires',
        directions: 'Portón verde',
        isDefault: true,
      },
      {
        address: 'Av. Siempre Viva 742',
        directions: '',
        isDefault: false,
      },
    ]);
  });

  it('uses the saved address instead of keeping a similar new one', async () => {
    const user = userEvent.setup();
    global.fetch = vi.fn((input: RequestInfo | URL) => {
      if (String(input) === '/api/csrf') {
        return jsonResponse({ success: true, data: { csrf_token: 'token' } });
      }
      return jsonResponse({ success: true, data: { customer: existingCustomer } });
    }) as never;
    const onOpenChange = vi.fn();

    render(
      <CustomerFormDialog
        open
        onOpenChange={onOpenChange}
        customer={existingCustomer}
        onSuccess={vi.fn()}
      />
    );

    await user.click(await screen.findByRole('button', { name: 'addAddress' }));
    const addressInputs = screen.getAllByLabelText(/^address/);
    await user.type(addressInputs[addressInputs.length - 1], 'Av. Siempre Viva 742');
    await user.click(screen.getByRole('button', { name: 'save' }));
    expect(await screen.findByText('similarAddressPrompt')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'useSavedAddress' }));
    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
    const body = JSON.parse(String(mutationCall()?.[1].body));
    expect(body.addresses).toEqual([
      {
        id: 'a1',
        address: 'Av. Siempre Viva 742, Buenos Aires',
        directions: 'Portón verde',
        isDefault: true,
      },
    ]);
  });

  it('reuses an exact normalized duplicate saved address without prompting', async () => {
    const user = userEvent.setup();
    global.fetch = vi.fn((input: RequestInfo | URL) => {
      if (String(input) === '/api/csrf') {
        return jsonResponse({ success: true, data: { csrf_token: 'token' } });
      }
      return jsonResponse({ success: true, data: { customer: existingCustomer } });
    }) as never;
    const onOpenChange = vi.fn();

    render(
      <CustomerFormDialog
        open
        onOpenChange={onOpenChange}
        customer={existingCustomer}
        onSuccess={vi.fn()}
      />
    );

    await user.click(await screen.findByRole('button', { name: 'addAddress' }));
    const addressInputs = screen.getAllByLabelText(/^address/);
    await user.type(addressInputs[addressInputs.length - 1], 'av. siempre viva 742, buenos aires');
    await user.click(screen.getByRole('button', { name: 'save' }));

    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
    expect(screen.queryByText('similarAddressPrompt')).not.toBeInTheDocument();
    const body = JSON.parse(String(mutationCall()?.[1].body));
    expect(body.addresses).toEqual([
      {
        id: 'a1',
        address: 'Av. Siempre Viva 742, Buenos Aires',
        directions: 'Portón verde',
        isDefault: true,
      },
    ]);
  });
});
