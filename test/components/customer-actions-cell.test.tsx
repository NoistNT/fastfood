import type { CustomerRow } from '@/modules/customers/types';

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

import { CustomerActionsCell } from '@/modules/dashboard/components/customer-actions-cell';

const customer: CustomerRow = {
  id: 'customer-1',
  name: 'Ana',
  phoneNumber: '5491111111111',
  addresses: [{ id: 'a1', address: 'Calle 1', directions: '', isDefault: true }],
  createdAt: new Date('2026-01-01T00:00:00Z'),
  updatedAt: new Date('2026-01-01T00:00:00Z'),
};

async function openDeleteDialog(user: ReturnType<typeof userEvent.setup>) {
  await user.click(
    screen.getByRole('button', {
      name: 'Features.dashboard.customers.actionsMenu:{"name":"Ana"}',
    })
  );
  await user.click(await screen.findByRole('menuitem', { name: 'Common.actions.delete' }));
  return screen.findByRole('dialog');
}

describe('CustomerActionsCell', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('closes the delete confirmation after a successful delete', async () => {
    const user = userEvent.setup();
    mutateJsonMock.mockResolvedValue({});
    render(<CustomerActionsCell customer={customer} />);

    const dialog = await openDeleteDialog(user);
    await user.click(
      within(dialog).getByRole('button', { name: 'Features.dashboard.customers.delete.confirm' })
    );

    await waitFor(() =>
      expect(mutateJsonMock).toHaveBeenCalledWith(
        '/api/customers/customer-1/delete',
        expect.objectContaining({
          fallbackErrorMessage: 'Features.dashboard.customers.deleteFailed',
        })
      )
    );
    expect(toastMock).toHaveBeenCalledWith({
      title: 'Features.dashboard.customers.toast.deleted',
    });
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(refreshMock).toHaveBeenCalled();
  });

  it('keeps the delete confirmation open when deleting fails', async () => {
    const user = userEvent.setup();
    mutateJsonMock.mockRejectedValue(new Error('Nope'));
    render(<CustomerActionsCell customer={customer} />);

    const dialog = await openDeleteDialog(user);
    await user.click(
      within(dialog).getByRole('button', { name: 'Features.dashboard.customers.delete.confirm' })
    );

    await waitFor(() =>
      expect(toastMock).toHaveBeenCalledWith({
        title: 'Features.dashboard.customers.deleteFailed',
        description: 'Nope',
        variant: 'destructive',
      })
    );
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(
      within(dialog).getByRole('button', {
        name: 'Features.dashboard.customers.delete.confirm',
      })
    ).toBeEnabled();
    expect(refreshMock).not.toHaveBeenCalled();
  });
  it('orders row actions with destructive delete last', async () => {
    const user = userEvent.setup();
    render(
      <CustomerActionsCell
        customer={customer}
        onEdit={vi.fn()}
        onMerge={vi.fn()}
      />
    );

    await user.click(
      screen.getByRole('button', {
        name: 'Features.dashboard.customers.actionsMenu:{"name":"Ana"}',
      })
    );
    const items = await screen.findAllByRole('menuitem');
    expect(items.map((item) => item.textContent)).toEqual([
      'Common.actions.edit',
      'Features.dashboard.customers.merge.action',
      'Common.actions.delete',
    ]);
    expect(items.at(-1)).toHaveClass('text-destructive');
  });
});
