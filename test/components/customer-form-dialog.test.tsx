import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}));

vi.mock('@/modules/core/hooks/use-csrf-token', () => ({
  useCSRFToken: () => ({ getToken: vi.fn(async () => 'token') }),
}));

vi.mock('@/lib/toast-notifications', () => ({
  toastNotifications: {
    success: { customerCreated: vi.fn(), customerUpdated: vi.fn() },
    error: { genericError: vi.fn() },
  },
}));

import { CustomerFormDialog } from '@/modules/dashboard/components/customer-form-dialog';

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
    global.fetch = vi.fn(
      () =>
        new Promise((resolve) => {
          resolveSubmit = resolve;
        })
    ) as never;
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
    await user.type(screen.getByLabelText('address'), 'Calle 1');
    await user.type(screen.getByLabelText('notes'), 'Portón verde');
    await user.click(screen.getByRole('button', { name: 'save' }));
    await waitFor(() => expect(global.fetch).toHaveBeenCalled());

    fireEvent.keyDown(document, { key: 'Escape', code: 'Escape' });
    expect(onOpenChange).not.toHaveBeenCalled();

    resolveSubmit(jsonResponse({ success: true, data: { customer: { id: 'c1' } } }));
    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
    expect(onSuccess).toHaveBeenCalled();
    const body = JSON.parse(
      String((global.fetch as ReturnType<typeof vi.fn>).mock.calls[0][1].body)
    );
    expect(body).toMatchObject({ name: 'Ana', address: 'Calle 1', notes: 'Portón verde' });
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
    global.fetch = vi.fn(() =>
      jsonResponse(
        {
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Phone number already belongs to an existing customer',
            details: { existingCustomerId: existing.id, customer: existing },
          },
        },
        false
      )
    ) as never;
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
    await user.type(screen.getByLabelText('phone'), '5491111111111');
    await user.click(screen.getByRole('button', { name: 'save' }));

    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(screen.getByText('duplicatePhone')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'openExisting' }));

    expect(onOpenExisting).toHaveBeenCalledWith(existing);
    expect(onOpenChange).not.toHaveBeenCalledWith(false);
  });
});
