import type { InventoryItem } from '@/modules/dashboard/inventory-queries';
import type * as UtilsModule from '@/lib/utils';

import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { refreshMock, mutateJsonMock, toastMock, exportCSVMock, authState } = vi.hoisted(() => ({
  refreshMock: vi.fn(),
  mutateJsonMock: vi.fn(),
  toastMock: vi.fn(),
  exportCSVMock: vi.fn(),
  authState: { roles: [{ name: 'admin' }] as { name: string }[] },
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
  useAuth: () => ({ user: { roles: authState.roles } }),
}));

vi.mock('@/lib/utils', async (importOriginal) => {
  const actual = await importOriginal<typeof UtilsModule>();
  return { ...actual, exportToCSV: exportCSVMock };
});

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
    authState.roles = [{ name: 'admin' }];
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
  it('searches, paginates, maps CSV export, and clears no-results with the shared directory', async () => {
    const user = userEvent.setup();
    const items = Array.from({ length: 12 }, (_, index) => {
      const suffix = String(index + 1).padStart(2, '0');
      return {
        ...item,
        id: `inv-${suffix}`,
        ingredientId: index + 1,
        ingredientName: `Ingredient ${suffix}`,
      };
    });
    render(<InventoryTable initialItems={items} />);

    const table = screen.getByRole('table');
    expect(within(table).queryByText('Ingredient 11')).not.toBeInTheDocument();
    expect(
      screen.getByText(
        'Features.dashboard.inventory.inventoryTable.pageInfo:{"page":1,"totalPages":2,"total":12}'
      )
    ).toBeInTheDocument();

    await user.click(screen.getAllByRole('button', { name: 'Common.table.next' })[0]);
    expect(within(screen.getByRole('table')).getByText('Ingredient 11')).toBeInTheDocument();

    const search = screen.getByRole('searchbox', {
      name: 'Features.dashboard.inventory.inventoryTable.search',
    });
    fireEvent.change(search, { target: { value: 'Ingredient 02' } });
    expect(within(screen.getByRole('table')).getByText('Ingredient 02')).toBeInTheDocument();
    expect(
      screen.getByText(
        'Features.dashboard.inventory.inventoryTable.pageInfo:{"page":1,"totalPages":1,"total":1}'
      )
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Common.table.exportCsv' }));
    expect(exportCSVMock).toHaveBeenCalledWith(
      [
        expect.objectContaining({
          'Features.dashboard.inventory.inventoryTable.columns.ingredient': 'Ingredient 02',
          'Features.dashboard.inventory.inventoryTable.columns.currentStock': '5',
          'Features.dashboard.inventory.inventoryTable.columns.minThreshold': '2',
          'Features.dashboard.inventory.inventoryTable.columns.unit': 'kg',
          'Features.dashboard.inventory.inventoryTable.columns.status':
            'Features.dashboard.inventory.inventoryTable.status.inStock',
        }),
      ],
      'inventory.csv',
      [
        'Features.dashboard.inventory.inventoryTable.columns.ingredient',
        'Features.dashboard.inventory.inventoryTable.columns.currentStock',
        'Features.dashboard.inventory.inventoryTable.columns.minThreshold',
        'Features.dashboard.inventory.inventoryTable.columns.unit',
        'Features.dashboard.inventory.inventoryTable.columns.status',
        'Features.dashboard.inventory.inventoryTable.columns.lastUpdated',
      ]
    );
    const [exportedRows] = exportCSVMock.mock.calls[0];
    expect(exportedRows[0]).not.toHaveProperty('id');
    expect(
      exportedRows[0]['Features.dashboard.inventory.inventoryTable.columns.lastUpdated']
    ).toMatch(/2026/);

    fireEvent.change(search, { target: { value: 'nothing here' } });
    expect(
      screen.getByText('Features.dashboard.inventory.inventoryTable.noResults')
    ).toBeInTheDocument();
    await user.click(
      screen.getByRole('button', {
        name: 'Features.dashboard.inventory.inventoryTable.clearSearch',
      })
    );
    expect(search).toHaveValue('');
    expect(
      screen.getByText(
        'Features.dashboard.inventory.inventoryTable.pageInfo:{"page":1,"totalPages":2,"total":12}'
      )
    ).toBeInTheDocument();
  });

  it('keeps inventory management admin-only while staff can adjust stock', async () => {
    const user = userEvent.setup();
    authState.roles = [{ name: 'staff' }];
    render(<InventoryTable initialItems={[item]} />);

    expect(
      screen.queryByRole('button', {
        name: 'Features.dashboard.inventory.inventoryTable.addItem',
      })
    ).not.toBeInTheDocument();

    await user.click(
      screen.getAllByRole('button', {
        name: 'Features.dashboard.inventory.inventoryTable.openMenu:{"name":"Tomato"}',
      })[0]
    );
    expect(
      await screen.findByRole('menuitem', {
        name: 'Features.dashboard.inventory.inventoryTable.actions.adjustStock',
      })
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('menuitem', {
        name: 'Features.dashboard.inventory.inventoryTable.actions.edit',
      })
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('menuitem', {
        name: 'Features.dashboard.inventory.inventoryTable.actions.delete',
      })
    ).not.toBeInTheDocument();
  });
});
