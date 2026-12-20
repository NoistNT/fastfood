import type { ProductWithIngredients } from '@/modules/products/types';
import type * as UtilsModule from '@/lib/utils';
import type * as ApiClientModule from '@/modules/core/lib/api-client';

import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { exportCSVMock, mutateJsonMock, refreshMock } = vi.hoisted(() => ({
  exportCSVMock: vi.fn(),
  mutateJsonMock: vi.fn(),
  refreshMock: vi.fn(),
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
  toast: vi.fn(),
  useToast: () => ({ toast: vi.fn() }),
}));

vi.mock('@/lib/utils', async (importOriginal) => {
  const actual = await importOriginal<typeof UtilsModule>();
  return { ...actual, exportToCSV: exportCSVMock };
});

vi.mock('@/modules/core/lib/api-client', async (importOriginal) => {
  const actual = await importOriginal<typeof ApiClientModule>();
  return { ...actual, mutateJson: mutateJsonMock };
});

import { ProductsDashboard } from '@/modules/dashboard/components/products-dashboard';

function makeProduct(
  id: number,
  name: string,
  overrides: Partial<ProductWithIngredients> = {}
): ProductWithIngredients {
  return {
    id,
    name,
    description: `${name} description`,
    price: '10.00',
    available: true,
    createdAt: new Date('2026-01-01T00:00:00Z'),
    updatedAt: new Date('2026-01-01T00:00:00Z'),
    ingredients: ['Ingredient'],
    ingredientIds: [1],
    ...overrides,
  };
}

const products = [
  makeProduct(1, 'Fries', { price: '5.50' }),
  makeProduct(2, 'Burger', { price: '10.00', description: 'Beef patty' }),
];

describe('ProductsDashboard', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mutateJsonMock.mockResolvedValue({});
  });

  it('uses the shared directory toolbar, maps CSV columns, and hides actions from column visibility', async () => {
    const user = userEvent.setup();
    render(
      <ProductsDashboard
        initialProducts={products}
        ingredients={[]}
        canManage
      />
    );

    const table = screen.getByRole('table');
    expect(within(table).getByText('Fries')).toBeInTheDocument();
    expect(
      screen.getByRole('searchbox', { name: 'Features.dashboard.products.search.placeholder' })
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Common.table.exportCsv' }));
    expect(exportCSVMock).toHaveBeenCalledWith(
      [
        {
          'Common.table.columns.name': 'Fries',
          'Common.table.columns.description': 'Fries description',
          'Common.table.columns.price': '$5.50',
          'Common.table.columns.ingredients': 'Ingredient',
          'Common.table.columns.status': 'Common.status.products.available',
        },
        {
          'Common.table.columns.name': 'Burger',
          'Common.table.columns.description': 'Beef patty',
          'Common.table.columns.price': '$10.00',
          'Common.table.columns.ingredients': 'Ingredient',
          'Common.table.columns.status': 'Common.status.products.available',
        },
      ],
      'products.csv',
      [
        'Common.table.columns.name',
        'Common.table.columns.description',
        'Common.table.columns.price',
        'Common.table.columns.ingredients',
        'Common.table.columns.status',
      ]
    );

    expect(
      within(table).getByRole('button', { name: 'Common.table.columns.description' })
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Common.table.columnsToggle' }));
    expect(
      await screen.findByRole('menuitemcheckbox', {
        name: 'Common.table.columns.description',
      })
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('menuitemcheckbox', { name: 'Common.table.columns.actions' })
    ).not.toBeInTheDocument();
    expect(screen.queryByRole('menuitemcheckbox', { name: 'description' })).not.toBeInTheDocument();
    await user.click(
      screen.getByRole('menuitemcheckbox', {
        name: 'Common.table.columns.description',
      })
    );
    expect(
      within(screen.getByRole('table')).queryByRole('button', {
        name: 'Common.table.columns.description',
      })
    ).not.toBeInTheDocument();
  });

  it('searches name, description, and ingredients, resets pagination, and clears no-match', async () => {
    const user = userEvent.setup();
    const manyProducts = Array.from({ length: 12 }, (_, index) => {
      const product = makeProduct(index + 1, `Product ${String(index + 1).padStart(2, '0')}`, {
        ingredients: index === 2 ? ['Cheese'] : ['Ingredient'],
      });
      return index === 1 ? { ...product, description: 'Crispy special sauce' } : product;
    });
    render(
      <ProductsDashboard
        initialProducts={manyProducts}
        ingredients={[]}
        canManage
      />
    );

    expect(within(screen.getByRole('table')).queryByText('Product 11')).not.toBeInTheDocument();
    await user.click(screen.getAllByRole('button', { name: 'Common.table.next' })[0]);
    expect(within(screen.getByRole('table')).getByText('Product 11')).toBeInTheDocument();

    const search = screen.getByRole('searchbox', {
      name: 'Features.dashboard.products.search.placeholder',
    });
    fireEvent.change(search, { target: { value: 'special sauce' } });
    expect(within(screen.getByRole('table')).getByText('Product 02')).toBeInTheDocument();
    expect(within(screen.getByRole('table')).queryByText('Product 11')).not.toBeInTheDocument();
    expect(
      screen.getByText('Features.dashboard.products.pageInfo:{"page":1,"totalPages":1,"total":1}')
    ).toBeInTheDocument();

    fireEvent.change(search, { target: { value: 'cheese' } });
    expect(within(screen.getByRole('table')).getByText('Product 03')).toBeInTheDocument();

    fireEvent.change(search, { target: { value: 'not a product' } });
    expect(screen.getByText('Features.dashboard.products.noResults')).toBeInTheDocument();
    await user.click(
      screen.getByRole('button', { name: 'Features.dashboard.products.search.clear' })
    );
    expect(search).toHaveValue('');
    expect(
      screen.getByText('Features.dashboard.products.pageInfo:{"page":1,"totalPages":2,"total":12}')
    ).toBeInTheDocument();
  });

  it('sorts and paginates the memoized product columns', async () => {
    const user = userEvent.setup();
    const manyProducts = Array.from({ length: 12 }, (_, index) =>
      makeProduct(index + 1, `Product ${String(index + 1).padStart(2, '0')}`)
    );
    render(
      <ProductsDashboard
        initialProducts={manyProducts}
        ingredients={[]}
        canManage
      />
    );

    const table = screen.getByRole('table');
    expect(within(table).queryByText('Product 11')).not.toBeInTheDocument();
    const next = screen.getAllByRole('button', { name: 'Common.table.next' })[0];
    expect(next).toBeEnabled();

    await user.click(next);
    expect(within(screen.getByRole('table')).getByText('Product 11')).toBeInTheDocument();

    await user.click(
      within(screen.getByRole('table')).getByRole('button', {
        name: 'Common.table.columns.name',
      })
    );
    const rows = within(screen.getByRole('table')).getAllByRole('row');
    expect(rows[1]).toHaveTextContent('Product 01');
    expect(
      within(screen.getByRole('table')).getByRole('columnheader', {
        name: 'Common.table.columns.name',
      })
    ).toHaveAttribute('aria-sort', 'ascending');
  });

  it('hides product management controls for read-only staff accounts', () => {
    render(
      <ProductsDashboard
        initialProducts={products}
        ingredients={[]}
        canManage={false}
      />
    );

    expect(screen.getByText('Features.dashboard.products.readOnlyNotice')).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Features.dashboard.products.addProduct' })
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /Features\.dashboard\.products\.actionsMenu/ })
    ).not.toBeInTheDocument();
    expect(
      within(screen.getByRole('table')).queryByRole('columnheader', {
        name: 'Common.table.columns.actions',
      })
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole('searchbox', { name: 'Features.dashboard.products.search.placeholder' })
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Common.table.exportCsv' })).toBeInTheDocument();
  });

  it('uses read-only empty copy for staff with an empty catalog', () => {
    render(
      <ProductsDashboard
        initialProducts={[]}
        ingredients={[]}
        canManage={false}
      />
    );

    expect(screen.getByText('Features.dashboard.products.emptyReadOnly')).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Features.dashboard.products.addProduct' })
    ).not.toBeInTheDocument();
  });

  it('archives a product, updates its row to unavailable, and hides the archive action', async () => {
    const user = userEvent.setup();
    render(
      <ProductsDashboard
        initialProducts={products}
        ingredients={[]}
        canManage
      />
    );

    await user.click(
      screen.getAllByRole('button', {
        name: 'Features.dashboard.products.actionsMenu:{"name":"Fries"}',
      })[0]
    );
    await user.click(await screen.findByRole('menuitem', { name: 'Common.actions.archive' }));
    const dialog = await screen.findByRole('dialog');
    await user.click(
      within(dialog).getByRole('button', {
        name: 'Features.dashboard.products.archive.confirm',
      })
    );

    await waitFor(() =>
      expect(mutateJsonMock).toHaveBeenCalledWith(
        '/api/products/1/delete',
        expect.objectContaining({ method: 'DELETE' })
      )
    );
    await waitFor(() =>
      expect(
        within(screen.getByRole('table')).getByText('Common.status.products.unavailable')
      ).toBeInTheDocument()
    );

    await user.click(
      screen.getAllByRole('button', {
        name: 'Features.dashboard.products.actionsMenu:{"name":"Fries"}',
      })[0]
    );
    expect(
      await screen.findByRole('menuitem', { name: 'Common.actions.edit' })
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('menuitem', { name: 'Common.actions.archive' })
    ).not.toBeInTheDocument();
  });
});
