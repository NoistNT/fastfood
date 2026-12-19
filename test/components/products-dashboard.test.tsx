import type { ProductWithIngredients } from '@/modules/products/types';
import type * as UtilsModule from '@/lib/utils';

import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { exportCSVMock } = vi.hoisted(() => ({ exportCSVMock: vi.fn() }));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: vi.fn() }),
}));

vi.mock('next-intl', () => ({
  useTranslations: (namespace?: string) => (key: string, values?: Record<string, unknown>) => {
    const full = namespace ? `${namespace}.${key}` : key;
    return values ? `${full}:${JSON.stringify(values)}` : full;
  },
}));

vi.mock('@/modules/core/hooks/use-csrf-token', () => ({
  useCSRFToken: () => ({ getToken: vi.fn(async () => 'token') }),
}));

vi.mock('@/modules/core/hooks/use-toast', () => ({
  toast: vi.fn(),
  useToast: () => ({ toast: vi.fn() }),
}));

vi.mock('@/lib/utils', async (importOriginal) => {
  const actual = await importOriginal<typeof UtilsModule>();
  return { ...actual, exportToCSV: exportCSVMock };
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
  });

  it('uses the cleaned DataTable toolbar, column toggle, and CSV export', async () => {
    const user = userEvent.setup();
    render(
      <ProductsDashboard
        initialProducts={products}
        ingredients={[]}
      />
    );

    const table = screen.getByRole('table');
    expect(within(table).getByText('Fries')).toBeInTheDocument();
    expect(screen.queryByRole('searchbox')).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Common.table.exportPdf' })
    ).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Common.table.exportCsv' }));
    expect(exportCSVMock).toHaveBeenCalledWith(products, 'products.csv');

    expect(
      within(table).getByRole('button', { name: 'Common.table.columns.description' })
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Common.table.columnsToggle' }));
    expect(
      await screen.findByRole('menuitemcheckbox', {
        name: 'Common.table.columns.description',
      })
    ).toBeInTheDocument();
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

  it('sorts and paginates the memoized product columns', async () => {
    const user = userEvent.setup();
    const manyProducts = Array.from({ length: 12 }, (_, index) =>
      makeProduct(index + 1, `Product ${String(index + 1).padStart(2, '0')}`)
    );
    render(
      <ProductsDashboard
        initialProducts={manyProducts}
        ingredients={[]}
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
  });
});
