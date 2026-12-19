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

describe('CustomerFormDialog', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('ignores dismissals while a submission is pending', async () => {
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

    await user.type(await screen.findByLabelText('fullName'), 'Ana');
    expect(screen.getByLabelText(/notes/).tagName).toBe('TEXTAREA');
    expect(screen.getByLabelText(/phone/)).toBeInTheDocument();
    await user.type(screen.getByLabelText(/address/), 'Calle 1');
    await user.type(screen.getByLabelText(/notes/), 'Portón verde');
    await user.click(screen.getByRole('button', { name: 'save' }));
    await waitFor(() => expect(global.fetch).toHaveBeenCalled());

    fireEvent.keyDown(document, { key: 'Escape', code: 'Escape' });
    expect(onOpenChange).not.toHaveBeenCalled();

    resolveSubmit(jsonResponse({ success: true, data: { customer: { id: 'c1' } } }));
    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
    expect(onSuccess).toHaveBeenCalled();
    const mutationCall = (global.fetch as ReturnType<typeof vi.fn>).mock.calls.find(
      ([url]) => String(url) === '/api/customers'
    ) as [string, RequestInit];
    const body = JSON.parse(String(mutationCall[1].body));
    expect(body).toMatchObject({ name: 'Ana', address: 'Calle 1', notes: 'Portón verde' });
    expect(mutationCall[1].headers).toMatchObject({ 'x-csrf-token': 'token' });
  });

  it('shows the existing customer offer when the phone is already taken', async () => {
    const user = userEvent.setup();
    const existing = {
      id: 'c-existing',
      name: 'Ana Real',
      phoneNumber: '5491111111111',
      address: 'Calle 1',
      notes: null,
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

    await user.type(await screen.findByLabelText('fullName'), 'Ana');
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

    await user.type(await screen.findByLabelText('fullName'), 'Ana');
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

    await user.type(await screen.findByLabelText('fullName'), '   ');
    await user.click(screen.getByRole('button', { name: 'save' }));
    expect(await screen.findByText('nameRequired')).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText('fullName'), {
      target: { value: 'a'.repeat(121) },
    });
    await user.click(screen.getByRole('button', { name: 'save' }));
    expect(await screen.findByText('nameTooLong')).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('offers a merge action for an edited customer with a duplicate phone', async () => {
    const user = userEvent.setup();
    const existing = {
      id: 'c-existing',
      name: 'Ana Real',
      phoneNumber: '5491111111111',
      address: 'Calle 1',
      notes: null,
    };
    const customer = {
      id: 'c-edit',
      name: 'Ana Draft',
      phoneNumber: '5491100000000',
      address: null,
      notes: null,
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
});
