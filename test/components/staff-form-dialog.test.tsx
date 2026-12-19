import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}));

vi.mock('@/modules/core/hooks/use-csrf-token', () => ({
  useCSRFToken: () => ({ getToken: vi.fn(async () => 'token') }),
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
    global.fetch = vi.fn(() =>
      jsonResponse({
        data: { staff: { name: 'Ana' }, setupUrl: 'http://localhost:3000/setup', emailSent: false },
      })
    ) as never;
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
    expect(roleSelect.tagName).toBe('SELECT');
    expect(roleSelect).toHaveClass(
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
    expect(roleSelect).toHaveValue('staff');
    expect(screen.getAllByRole('option')).toHaveLength(3);

    await user.selectOptions(roleSelect, 'admin');
    expect(roleSelect).toHaveValue('admin');

    await user.type(screen.getByLabelText('form.name'), 'Ana');
    await user.type(screen.getByLabelText('form.email'), 'ana@example.com');
    await user.click(screen.getByRole('button', { name: 'form.save' }));

    await waitFor(() => expect(onCreated).toHaveBeenCalled());
    const body = JSON.parse(
      String((global.fetch as ReturnType<typeof vi.fn>).mock.calls[0][1].body)
    );
    expect(body).toMatchObject({ name: 'Ana', email: 'ana@example.com', roleName: 'admin' });
  });
});
