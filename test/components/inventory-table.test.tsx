import type { InventoryItem } from '@/modules/dashboard/inventory-queries';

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
  useLocale: () => 'en',
}));

vi.mock('@/modules/core/hooks/use-toast', () => ({
  toast: toastMock,
}));

vi.mock('@/modules/core/lib/api-client', () => ({
  mutateJson: mutateJsonMock,
}));

vi.mock('@/modules/auth/context/auth-context', () => ({
  useAuth: () => ({ user: { roles: [{ name: 'admin' }] } }),
}));

vi.stubGlobal(
  'ResizeObserver',
  class {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
);

import { InventoryTable } from '@/modules/dashboard/components/inventory-table';

const item: InventoryItem = {
  id: 'inv-1',
  ingredientId: 1,
  ingredientName: 'Tomato',
  quantity: 5,
  minThreshold: 2,
  unit: 'kg',
  price: '1.00',
  lastUpdated: new Date('2026-01-01T00:00:00Z'),
};

async function openDeleteDialog(user: ReturnType<typeof userEvent.setup>) {
  const triggers = screen.getAllByRole('button', {
    name: 'Features.dashboard.inventory.inventoryTable.openMenu:{"name":"Tomato"}',
  });
  await user.click(triggers[0]);
  await user.click(
    await screen.findByRole('menuitem', {
      name: 'Features.dashboard.inventory.inventoryTable.actions.delete',
    })
  );
  return screen.findByRole('dialog');
}

describe('InventoryTable', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('closes the delete confirmation after a successful delete', async () => {
    const user = userEvent.setup();
    mutateJsonMock.mockResolvedValue({});
    render(<InventoryTable initialItems={[item]} />);

    const dialog = await openDeleteDialog(user);
    await user.click(
      within(dialog).getByRole('button', {
        name: 'Features.dashboard.inventory.inventoryTable.deleteIngredient.confirm',
      })
    );

    await waitFor(() =>
      expect(mutateJsonMock).toHaveBeenCalledWith(
        '/api/ingredients/1',
        expect.objectContaining({ method: 'DELETE' })
      )
    );
    expect(toastMock).toHaveBeenCalledWith({
      title: 'Features.dashboard.inventory.toast.deleted',
    });
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(refreshMock).toHaveBeenCalled();
  });

  it('keeps the delete confirmation open when deleting fails', async () => {
    const user = userEvent.setup();
    mutateJsonMock.mockRejectedValue(new Error('Nope'));
    render(<InventoryTable initialItems={[item]} />);

    const dialog = await openDeleteDialog(user);
    await user.click(
      within(dialog).getByRole('button', {
        name: 'Features.dashboard.inventory.inventoryTable.deleteIngredient.confirm',
      })
    );

    await waitFor(() =>
      expect(toastMock).toHaveBeenCalledWith({
        title: 'Features.dashboard.inventory.inventoryTable.deleteIngredient.failed',
        description: 'Nope',
        variant: 'destructive',
      })
    );
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(
      within(dialog).getByRole('button', {
        name: 'Features.dashboard.inventory.inventoryTable.deleteIngredient.confirm',
      })
    ).toBeEnabled();
    expect(refreshMock).not.toHaveBeenCalled();
  });
});
