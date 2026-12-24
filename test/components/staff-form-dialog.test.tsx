import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}));

import { StaffFormDialog } from '@/modules/dashboard/components/staff-form-dialog';

vi.stubGlobal(
  'ResizeObserver',
  class {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
);

function jsonResponse(payload: unknown, ok = true) {
  return Promise.resolve({
    ok,
    json: () => Promise.resolve(payload),
  });
}

describe('StaffFormDialog', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders the role select with shared primitive styling and submits the chosen role', async () => {
    const user = userEvent.setup();
    global.fetch = vi.fn((input: RequestInfo | URL) => {
      if (String(input) === '/api/csrf') {
        return jsonResponse({ success: true, data: { csrf_token: 'token' } });
      }
      return jsonResponse({
        data: { staff: { name: 'Ana' }, setupUrl: 'http://localhost:3000/setup', emailSent: false },
      });
    }) as never;
    const onOpenChange = vi.fn();
    const onCreated = vi.fn();

    render(
      <StaffFormDialog
        open
        onOpenChange={onOpenChange}
        onCreated={onCreated}
      />
    );

    const roleSelect = await screen.findByLabelText('form.role');
    expect(roleSelect.tagName).toBe('BUTTON');
    expect(roleSelect).toHaveAttribute('data-slot', 'select');
    expect(roleSelect).toHaveClass('w-full');
    expect(roleSelect).toHaveTextContent('form.roleStaff');

    await user.click(roleSelect);
    const listbox = await screen.findByRole('listbox');
    expect(within(listbox).getAllByRole('option')).toHaveLength(3);
    await user.click(within(listbox).getByRole('option', { name: 'form.roleAdmin' }));
    expect(roleSelect).toHaveTextContent('form.roleAdmin');

    await user.type(screen.getByLabelText('form.name'), 'Ana');
    await user.type(screen.getByLabelText('form.email'), 'ana@example.com');
    await user.click(screen.getByRole('button', { name: 'form.save' }));

    await waitFor(() => expect(onCreated).toHaveBeenCalled());
    expect(onOpenChange).not.toHaveBeenCalled();
    const mutationCall = (global.fetch as ReturnType<typeof vi.fn>).mock.calls.find(
      ([url]) => String(url) === '/api/staff'
    ) as [string, RequestInit];
    const body = JSON.parse(String(mutationCall[1].body));
    expect(body).toMatchObject({ name: 'Ana', email: 'ana@example.com', roleName: 'admin' });
    expect(mutationCall[1].headers).toMatchObject({ 'x-csrf-token': 'token' });
  });

  it('keeps the dialog open after a failed save and clears the error on dismissal', async () => {
    const user = userEvent.setup();
    global.fetch = vi.fn((input: RequestInfo | URL) => {
      if (String(input) === '/api/csrf') {
        return jsonResponse({ success: true, data: { csrf_token: 'token' } });
      }
      return jsonResponse({ error: { message: 'Nope' } }, false);
    }) as never;
    const onOpenChange = vi.fn();
    const onCreated = vi.fn();

    render(
      <StaffFormDialog
        open
        onOpenChange={onOpenChange}
        onCreated={onCreated}
      />
    );

    await user.type(await screen.findByLabelText('form.name'), 'Ana');
    await user.type(screen.getByLabelText('form.email'), 'ana@example.com');
    await user.click(screen.getByRole('button', { name: 'form.save' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('form.saveFailed');
    expect(screen.getByRole('button', { name: 'form.save' })).toBeEnabled();
    expect(onCreated).not.toHaveBeenCalled();
    expect(onOpenChange).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: 'form.cancel' }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});
