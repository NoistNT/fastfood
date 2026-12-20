import type { StaffRow } from '@/modules/staff/staff';

import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { refreshMock, mutateJsonMock, toastMock } = vi.hoisted(() => ({
  refreshMock: vi.fn(),
  mutateJsonMock: vi.fn(),
  toastMock: vi.fn(),
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: refreshMock }),
}));

vi.mock('next-intl', () => ({
  useTranslations: (namespace?: string) => (key: string, values?: Record<string, unknown>) => {
    const full = namespace ? `${namespace}.${key}` : key;
    return values ? `${full}:${JSON.stringify(values)}` : full;
  },
}));

vi.mock('@/modules/core/hooks/use-toast', () => ({
  toast: toastMock,
}));

vi.mock('@/modules/core/lib/api-client', () => ({
  mutateJson: mutateJsonMock,
}));

import { StaffRowActions } from '@/modules/dashboard/components/staff-row-actions';

const staff: StaffRow = {
  id: 'staff-1',
  name: 'Ana',
  email: 'ana@example.com',
  role: 'staff',
  active: true,
  lastLoginAt: null,
  createdAt: new Date('2026-01-01T00:00:00Z'),
};

async function openRoleDialog(user: ReturnType<typeof userEvent.setup>) {
  await user.click(
    screen.getByRole('button', {
      name: 'Features.dashboard.staff.actionsMenu:{"name":"Ana"}',
    })
  );
  await user.click(
    await screen.findByRole('menuitem', { name: 'Features.dashboard.staff.makeAdmin' })
  );
  return screen.findByRole('dialog');
}

describe('StaffRowActions', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('closes the role confirmation after a successful change', async () => {
    const user = userEvent.setup();
    mutateJsonMock.mockResolvedValue({ staff: {} });
    render(
      <StaffRowActions
        staff={staff}
        currentUserId="current-user"
      />
    );

    const dialog = await openRoleDialog(user);
    await user.click(
      within(dialog).getByRole('button', { name: 'Features.dashboard.staff.confirm' })
    );

    await waitFor(() =>
      expect(mutateJsonMock).toHaveBeenCalledWith(
        '/api/staff/staff-1/role',
        expect.objectContaining({ json: { roleName: 'admin' } })
      )
    );
    expect(toastMock).toHaveBeenCalledWith({
      description: 'Features.dashboard.staff.actionSuccess',
    });
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(refreshMock).toHaveBeenCalled();
  });

  it('keeps the role confirmation open when the change fails', async () => {
    const user = userEvent.setup();
    mutateJsonMock.mockRejectedValue(new Error('Nope'));
    render(
      <StaffRowActions
        staff={staff}
        currentUserId="current-user"
      />
    );

    const dialog = await openRoleDialog(user);
    await user.click(
      within(dialog).getByRole('button', { name: 'Features.dashboard.staff.confirm' })
    );

    await waitFor(() =>
      expect(toastMock).toHaveBeenCalledWith({
        title: 'Features.dashboard.staff.actionFailed',
        variant: 'destructive',
      })
    );
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(
      within(dialog).getByRole('button', { name: 'Features.dashboard.staff.confirm' })
    ).toBeEnabled();
    expect(refreshMock).not.toHaveBeenCalled();
  });

  it('shows the setup link dialog without refreshing the roster row', async () => {
    const user = userEvent.setup();
    mutateJsonMock.mockResolvedValue({
      url: 'http://localhost:3000/reset-password?token=reset-token',
      emailSent: false,
    });
    render(
      <StaffRowActions
        staff={staff}
        currentUserId="current-user"
      />
    );

    await user.click(
      screen.getByRole('button', {
        name: 'Features.dashboard.staff.actionsMenu:{"name":"Ana"}',
      })
    );
    await user.click(
      await screen.findByRole('menuitem', {
        name: 'Features.dashboard.staff.sendSetupLink',
      })
    );

    await waitFor(() =>
      expect(mutateJsonMock).toHaveBeenCalledWith(
        '/api/staff/staff-1/reset-link',
        expect.objectContaining({ json: {} })
      )
    );
    expect(await screen.findByLabelText('Features.dashboard.staff.setup.linkLabel')).toHaveValue(
      'http://localhost:3000/reset-password?token=reset-token'
    );
    expect(refreshMock).not.toHaveBeenCalled();
  });

  it('lists role, setup link, and status actions with destructive deactivation last', async () => {
    const user = userEvent.setup();
    render(
      <StaffRowActions
        staff={staff}
        currentUserId="current-user"
      />
    );

    await user.click(
      screen.getByRole('button', {
        name: 'Features.dashboard.staff.actionsMenu:{"name":"Ana"}',
      })
    );
    const items = await screen.findAllByRole('menuitem');
    expect(items.map((item) => item.textContent)).toEqual([
      'Features.dashboard.staff.makeAdmin',
      'Features.dashboard.staff.makeDelivery',
      'Features.dashboard.staff.sendSetupLink',
      'Features.dashboard.staff.deactivate',
    ]);
    expect(items.at(-1)).toHaveClass('text-destructive');
  });
});
