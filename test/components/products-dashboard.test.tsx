import type { ProductWithIngredients } from '@/modules/products/types';
import type * as UtilsModule from '@/lib/utils';
import type * as ApiClientModule from '@/modules/core/lib/api-client';
import type { ReactElement } from 'react';

import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { exportCSVMock, mutateJsonMock, refreshMock, toastMock } = vi.hoisted(() => ({
  exportCSVMock: vi.fn(),
  mutateJsonMock: vi.fn(),
  refreshMock: vi.fn(),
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
  useToast: () => ({ toast: toastMock }),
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

vi.stubGlobal(
  'ResizeObserver',
  class {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
);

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

function getDesktop() {
  return screen.getByTestId('products-desktop');
}

function getMobile() {
  return screen.getByTestId('products-mobile');
}

function getMobileSection(label: string) {
  return within(getMobile())
    .getByRole('heading', { name: label })
    .closest('section') as HTMLElement;
}

function lastToast() {
  return toastMock.mock.calls.at(-1)?.[0] as
    | {
        title?: string;
        description?: string;
        variant?: string;
        action?: ReactElement<{ onClick?: () => void }>;
      }
    | undefined;
}

describe('ProductsDashboard desktop', () => {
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

    const desktop = getDesktop();
    const table = within(desktop).getByRole('table');
    expect(within(table).getByText('Fries')).toBeInTheDocument();
    expect(
      within(desktop).getByRole('searchbox', {
        name: 'Features.dashboard.products.search.label',
      })
    ).toBeInTheDocument();
    expect(
      within(getMobile()).queryByRole('button', { name: 'Common.table.columnsToggle' })
    ).not.toBeInTheDocument();

    await user.click(within(desktop).getByRole('button', { name: 'Common.table.exportCsv' }));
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
    await user.click(within(desktop).getByRole('button', { name: 'Common.table.columnsToggle' }));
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
      within(within(desktop).getByRole('table')).queryByRole('button', {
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

    const desktop = getDesktop();
    const desktopTable = () => within(desktop).getByRole('table');
    expect(within(desktopTable()).queryByText('Product 11')).not.toBeInTheDocument();
    await user.click(within(desktop).getAllByRole('button', { name: 'Common.table.next' })[0]);
    expect(within(desktopTable()).getByText('Product 11')).toBeInTheDocument();

    const search = within(desktop).getByRole('searchbox', {
      name: 'Features.dashboard.products.search.label',
    });
    fireEvent.change(search, { target: { value: 'special sauce' } });
    expect(within(desktopTable()).getByText('Product 02')).toBeInTheDocument();
    expect(within(desktopTable()).queryByText('Product 11')).not.toBeInTheDocument();
    expect(
      within(desktop).getByText(
        'Features.dashboard.products.pageInfo:{"page":1,"totalPages":1,"total":1}'
      )
    ).toBeInTheDocument();

    fireEvent.change(search, { target: { value: 'cheese' } });
    expect(within(desktopTable()).getByText('Product 03')).toBeInTheDocument();

    fireEvent.change(search, { target: { value: 'not a product' } });
    expect(within(desktop).getByText('Features.dashboard.products.noResults')).toBeInTheDocument();
    await user.click(
      within(desktop).getByRole('button', { name: 'Features.dashboard.products.search.clear' })
    );
    expect(search).toHaveValue('');
    expect(
      within(desktop).getByText(
        'Features.dashboard.products.pageInfo:{"page":1,"totalPages":2,"total":12}'
      )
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

    const desktop = getDesktop();
    const table = within(desktop).getByRole('table');
    expect(within(table).queryByText('Product 11')).not.toBeInTheDocument();
    const next = within(desktop).getByRole('button', { name: 'Common.table.next' });
    expect(next).toBeEnabled();

    await user.click(next);
    expect(within(within(desktop).getByRole('table')).getByText('Product 11')).toBeInTheDocument();

    await user.click(
      within(within(desktop).getByRole('table')).getByRole('button', {
        name: 'Common.table.columns.name',
      })
    );
    const rows = within(within(desktop).getByRole('table')).getAllByRole('row');
    expect(rows[1]).toHaveTextContent('Product 01');
    expect(
      within(within(desktop).getByRole('table')).getByRole('columnheader', {
        name: 'Common.table.columns.name',
      })
    ).toHaveAttribute('aria-sort', 'ascending');
  });

  it('hides desktop product management controls for read-only staff accounts', () => {
    render(
      <ProductsDashboard
        initialProducts={products}
        ingredients={[]}
        canManage={false}
      />
    );

    const desktop = getDesktop();
    expect(
      within(desktop).getByText('Features.dashboard.products.readOnlyNotice')
    ).toBeInTheDocument();
    expect(
      within(desktop).queryByRole('button', { name: 'Features.dashboard.products.addProduct' })
    ).not.toBeInTheDocument();
    expect(
      within(desktop).queryByRole('button', { name: /Features\.dashboard\.products\.actionsMenu/ })
    ).not.toBeInTheDocument();
    expect(
      within(within(desktop).getByRole('table')).queryByRole('columnheader', {
        name: 'Common.table.columns.actions',
      })
    ).not.toBeInTheDocument();
    expect(
      within(desktop).getByRole('searchbox', {
        name: 'Features.dashboard.products.search.label',
      })
    ).toBeInTheDocument();
    expect(
      within(desktop).getByRole('button', { name: 'Common.table.exportCsv' })
    ).toBeInTheDocument();
  });

  it('uses read-only empty copy for staff with an empty catalog', () => {
    render(
      <ProductsDashboard
        initialProducts={[]}
        ingredients={[]}
        canManage={false}
      />
    );

    expect(
      within(getDesktop()).getByText('Features.dashboard.products.emptyReadOnly')
    ).toBeInTheDocument();
    expect(
      within(getMobile()).getByText('Features.dashboard.products.emptyReadOnly')
    ).toBeInTheDocument();
    expect(
      within(getMobile()).queryByRole('button', { name: 'Features.dashboard.products.addProduct' })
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

    const desktop = getDesktop();
    await user.click(
      within(desktop).getByRole('button', {
        name: 'Features.dashboard.products.actionsMenu:{"name":"Fries"}',
      })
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
        within(within(desktop).getByRole('table')).getByText('Common.status.products.unavailable')
      ).toBeInTheDocument()
    );

    await user.click(
      within(desktop).getByRole('button', {
        name: 'Features.dashboard.products.actionsMenu:{"name":"Fries"}',
      })
    );
    expect(
      await screen.findByRole('menuitem', { name: 'Common.actions.edit' })
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('menuitem', { name: 'Common.actions.archive' })
    ).not.toBeInTheDocument();
  });
});

describe('ProductsDashboard mobile catalog', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mutateJsonMock.mockResolvedValue({});
  });

  it('renders the full search-filtered catalog in availability sections with live counts', async () => {
    const user = userEvent.setup();
    const manyProducts = Array.from({ length: 12 }, (_, index) => {
      const product = makeProduct(index + 1, `Product ${String(index + 1).padStart(2, '0')}`, {
        available: index !== 0,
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

    const mobile = getMobile();
    expect(within(mobile).getAllByRole('article')).toHaveLength(12);
    expect(within(mobile).getByRole('article', { name: 'Product 12' })).toBeInTheDocument();
    expect(
      within(mobile).queryByRole('button', { name: 'Common.table.next' })
    ).not.toBeInTheDocument();

    const tabs = within(mobile).getAllByRole('tab');
    expect(tabs).toHaveLength(3);
    expect(tabs[0]).toHaveTextContent('Features.dashboard.products.mobile.filters.all');
    expect(tabs[0]).toHaveTextContent('12');
    expect(tabs[1]).toHaveTextContent('11');
    expect(tabs[2]).toHaveTextContent('1');

    const unavailableSection = getMobileSection('Common.status.products.unavailable');
    expect(
      within(unavailableSection).getByRole('article', { name: 'Product 01' })
    ).toBeInTheDocument();
    expect(
      within(mobile).getByText('Features.dashboard.products.mobile.sections.hiddenHint')
    ).toBeInTheDocument();

    await user.click(within(mobile).getAllByRole('tab')[1]);
    expect(within(mobile).getAllByRole('article')).toHaveLength(11);
    expect(
      within(mobile).queryByRole('heading', { name: 'Common.status.products.unavailable' })
    ).not.toBeInTheDocument();

    await user.click(within(mobile).getAllByRole('tab')[2]);
    expect(within(mobile).getAllByRole('article')).toHaveLength(1);
    expect(within(mobile).getByRole('article', { name: 'Product 01' })).toBeInTheDocument();

    await user.click(within(mobile).getAllByRole('tab')[0]);
    const search = within(mobile).getByRole('searchbox', {
      name: 'Features.dashboard.products.search.label',
    });
    expect(search).toHaveAttribute(
      'placeholder',
      'Features.dashboard.products.search.shortPlaceholder'
    );
    fireEvent.change(search, { target: { value: 'special sauce' } });
    expect(within(mobile).getAllByRole('article')).toHaveLength(1);
    expect(within(mobile).getByRole('article', { name: 'Product 02' })).toBeInTheDocument();
    expect(within(mobile).getAllByRole('tab')[0]).toHaveTextContent('1');
    expect(within(mobile).getAllByRole('tab')[1]).toHaveTextContent('1');
    expect(within(mobile).getAllByRole('tab')[2]).toHaveTextContent('0');

    fireEvent.change(search, { target: { value: 'cheese' } });
    expect(within(mobile).getByRole('article', { name: 'Product 03' })).toBeInTheDocument();
  });

  it('supports arrow-key navigation across availability tabs', () => {
    render(
      <ProductsDashboard
        initialProducts={products}
        ingredients={[]}
        canManage
      />
    );
    const mobile = getMobile();
    const tabs = within(mobile).getAllByRole('tab');
    expect(tabs[0]).toHaveAttribute('aria-selected', 'true');
    fireEvent.keyDown(tabs[0], { key: 'ArrowRight' });
    expect(within(mobile).getAllByRole('tab')[1]).toHaveAttribute('aria-selected', 'true');
    expect(within(mobile).getAllByRole('tab')[1]).toHaveFocus();
    fireEvent.keyDown(within(mobile).getAllByRole('tab')[1], { key: 'End' });
    expect(within(mobile).getAllByRole('tab')[2]).toHaveAttribute('aria-selected', 'true');
    fireEvent.keyDown(within(mobile).getAllByRole('tab')[2], { key: 'Home' });
    expect(within(mobile).getAllByRole('tab')[0]).toHaveAttribute('aria-selected', 'true');
  });

  it('shows clear-search for no matches and show-all for an empty status filter', async () => {
    const user = userEvent.setup();
    render(
      <ProductsDashboard
        initialProducts={products}
        ingredients={[]}
        canManage
      />
    );
    const mobile = getMobile();
    const search = within(mobile).getByRole('searchbox', {
      name: 'Features.dashboard.products.search.label',
    });

    fireEvent.change(search, { target: { value: 'not a product' } });
    expect(within(mobile).getByText('Features.dashboard.products.noResults')).toBeInTheDocument();
    await user.click(
      within(mobile).getByRole('button', { name: 'Features.dashboard.products.search.clear' })
    );
    expect(search).toHaveValue('');
    expect(within(mobile).getAllByRole('article')).toHaveLength(2);

    await user.click(within(mobile).getAllByRole('tab')[2]);
    expect(
      within(mobile).getByText('Features.dashboard.products.mobile.noUnavailable')
    ).toBeInTheDocument();
    await user.click(
      within(mobile).getByRole('button', { name: 'Features.dashboard.products.mobile.showAll' })
    );
    expect(within(mobile).getAllByRole('article')).toHaveLength(2);
    expect(within(mobile).getAllByRole('tab')[0]).toHaveAttribute('aria-selected', 'true');
  });

  it('shows the no-available empty state with a show-all recovery', async () => {
    const user = userEvent.setup();
    render(
      <ProductsDashboard
        initialProducts={[makeProduct(1, 'Fries', { available: false })]}
        ingredients={[]}
        canManage
      />
    );
    const mobile = getMobile();
    await user.click(within(mobile).getAllByRole('tab')[1]);
    expect(
      within(mobile).getByText('Features.dashboard.products.mobile.noAvailable')
    ).toBeInTheDocument();
    await user.click(
      within(mobile).getByRole('button', { name: 'Features.dashboard.products.mobile.showAll' })
    );
    expect(within(mobile).getByRole('article', { name: 'Fries' })).toBeInTheDocument();
  });

  it('optimistically toggles availability, PATCHes the product, and supports undo', async () => {
    const user = userEvent.setup();
    render(
      <ProductsDashboard
        initialProducts={products}
        ingredients={[]}
        canManage
      />
    );
    const mobile = getMobile();
    const friesSwitch = within(mobile).getByRole('switch', {
      name: 'Features.dashboard.products.availability.toggleLabel:{"name":"Fries"}',
    });
    expect(friesSwitch).toBeChecked();

    await user.click(friesSwitch);

    await waitFor(() =>
      expect(
        within(getMobileSection('Common.status.products.unavailable')).getByRole('article', {
          name: 'Fries',
        })
      ).toBeInTheDocument()
    );
    expect(mutateJsonMock).toHaveBeenCalledWith(
      '/api/products/1',
      expect.objectContaining({
        method: 'PATCH',
        json: { available: false },
      })
    );
    const toast = lastToast();
    expect(toast?.title).toBe(
      'Features.dashboard.products.availability.markedUnavailable:{"name":"Fries"}'
    );
    expect(toast?.action).toBeDefined();

    await act(async () => {
      toast?.action?.props.onClick?.();
    });
    await waitFor(() =>
      expect(
        mutateJsonMock.mock.calls.some(
          (call) =>
            call[0] === '/api/products/1' &&
            call[1]?.method === 'PATCH' &&
            call[1]?.json?.available === true
        )
      ).toBe(true)
    );
    await waitFor(() =>
      expect(
        within(getMobileSection('Common.status.products.available')).getByRole('article', {
          name: 'Fries',
        })
      ).toBeInTheDocument()
    );
  });

  it('reverts the optimistic availability change and shows a destructive toast on failure', async () => {
    const user = userEvent.setup();
    mutateJsonMock.mockRejectedValueOnce(new Error('Nope'));
    render(
      <ProductsDashboard
        initialProducts={products}
        ingredients={[]}
        canManage
      />
    );
    const mobile = getMobile();
    await user.click(
      within(mobile).getByRole('switch', {
        name: 'Features.dashboard.products.availability.toggleLabel:{"name":"Fries"}',
      })
    );

    await waitFor(() =>
      expect(
        within(getMobileSection('Common.status.products.available')).getByRole('article', {
          name: 'Fries',
        })
      ).toBeInTheDocument()
    );
    expect(
      within(mobile).getByRole('switch', {
        name: 'Features.dashboard.products.availability.toggleLabel:{"name":"Fries"}',
      })
    ).toBeChecked();
    expect(lastToast()).toMatchObject({
      title: 'Features.dashboard.products.availability.updateFailed',
      description: 'Nope',
      variant: 'destructive',
    });
  });

  it('expands the card in place with description, ingredients, edit, and conditional archive', async () => {
    const user = userEvent.setup();
    render(
      <ProductsDashboard
        initialProducts={[
          makeProduct(1, 'Fries', { description: 'Fresh fries', ingredients: ['Potato', 'Salt'] }),
          makeProduct(2, 'Burger', { available: false }),
        ]}
        ingredients={[]}
        canManage
      />
    );
    const mobile = getMobile();
    const friesCard = within(mobile).getByRole('article', { name: 'Fries' });
    const burgerCard = within(mobile).getByRole('article', { name: 'Burger' });
    const description = within(friesCard).getByText('Fresh fries');
    const toggle = within(friesCard).getByRole('button', {
      name: /Features\.dashboard\.products\.mobile\.ingredientsCount/,
    });
    const tray = document.getElementById(toggle.getAttribute('aria-controls') ?? '');
    expect(tray).not.toBeNull();
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(tray).toHaveAttribute('aria-hidden', 'true');
    expect(description).toHaveClass('truncate');
    expect(description.compareDocumentPosition(toggle)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);

    await user.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(tray).toHaveAttribute('aria-hidden', 'false');
    expect(within(friesCard).getByText('Fresh fries')).toBe(description);
    expect(description).not.toHaveClass('truncate');
    expect(
      within(friesCard).getByText('Features.dashboard.products.form.ingredients')
    ).toBeInTheDocument();
    expect(within(friesCard).getByText('Potato')).toBeInTheDocument();
    expect(within(tray as HTMLElement).queryByText('Fresh fries')).not.toBeInTheDocument();
    expect(
      within(friesCard).getByRole('button', { name: 'Features.dashboard.products.editProduct' })
    ).toBeInTheDocument();
    expect(
      within(friesCard).getByRole('button', { name: 'Common.actions.archive' })
    ).toBeInTheDocument();

    expect(friesCard).toHaveClass('border-border');
    expect(burgerCard).toHaveClass('border-destructive/50');
    await user.click(
      within(burgerCard).getByRole('button', {
        name: /Features\.dashboard\.products\.mobile\.ingredientsCount/,
      })
    );
    expect(
      within(burgerCard).queryByRole('button', { name: 'Common.actions.archive' })
    ).not.toBeInTheDocument();
    expect(
      within(burgerCard).getByRole('button', { name: 'Features.dashboard.products.editProduct' })
    ).toBeInTheDocument();

    await user.click(
      within(friesCard).getByRole('button', { name: 'Features.dashboard.products.editProduct' })
    );
    const dialog = await screen.findByRole('dialog');
    expect(
      within(dialog).getByText('Features.dashboard.products.form.editProductTitle')
    ).toBeInTheDocument();
    expect(within(dialog).getByLabelText('Features.dashboard.products.form.name')).toHaveValue(
      'Fries'
    );
    await user.click(
      within(dialog).getByRole('button', { name: 'Features.dashboard.products.form.cancel' })
    );
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('archives from the confirmation sheet and restores through the toast undo', async () => {
    const user = userEvent.setup();
    render(
      <ProductsDashboard
        initialProducts={products}
        ingredients={[]}
        canManage
      />
    );
    const mobile = getMobile();
    const friesCard = within(mobile).getByRole('article', { name: 'Fries' });
    await user.click(
      within(friesCard).getByRole('button', {
        name: /Features\.dashboard\.products\.mobile\.ingredientsCount/,
      })
    );
    await user.click(within(friesCard).getByRole('button', { name: 'Common.actions.archive' }));

    const dialog = await screen.findByRole('dialog');
    expect(
      within(dialog).getByText('Features.dashboard.products.archive.title')
    ).toBeInTheDocument();
    expect(within(dialog).getByText('Fries')).toBeInTheDocument();
    await user.click(
      within(dialog).getByRole('button', { name: 'Features.dashboard.products.archive.confirm' })
    );

    await waitFor(() =>
      expect(mutateJsonMock).toHaveBeenCalledWith(
        '/api/products/1/delete',
        expect.objectContaining({ method: 'DELETE' })
      )
    );
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(
      within(getMobileSection('Common.status.products.unavailable')).getByRole('article', {
        name: 'Fries',
      })
    ).toBeInTheDocument();
    const toast = lastToast();
    expect(toast?.title).toBe('Features.dashboard.products.archive.success');
    expect(toast?.action).toBeDefined();

    await act(async () => {
      toast?.action?.props.onClick?.();
    });
    await waitFor(() =>
      expect(mutateJsonMock).toHaveBeenCalledWith(
        '/api/products/1',
        expect.objectContaining({ method: 'PATCH', json: { available: true } })
      )
    );
    await waitFor(() =>
      expect(
        within(getMobileSection('Common.status.products.available')).getByRole('article', {
          name: 'Fries',
        })
      ).toBeInTheDocument()
    );
  });

  it('keeps mobile read-only staff without mutation controls while retaining export and notice', async () => {
    const user = userEvent.setup();
    render(
      <ProductsDashboard
        initialProducts={products}
        ingredients={[]}
        canManage={false}
      />
    );
    const mobile = getMobile();
    expect(
      within(mobile).getByText('Features.dashboard.products.readOnlyNotice')
    ).toBeInTheDocument();
    expect(within(mobile).queryByRole('switch')).not.toBeInTheDocument();
    expect(
      within(mobile).queryByRole('button', { name: 'Features.dashboard.products.addProduct' })
    ).not.toBeInTheDocument();
    expect(
      within(mobile).queryByRole('button', { name: 'Features.dashboard.products.editProduct' })
    ).not.toBeInTheDocument();
    expect(
      within(mobile).queryByRole('button', { name: 'Common.actions.archive' })
    ).not.toBeInTheDocument();
    expect(
      within(mobile).getByRole('button', { name: 'Features.dashboard.products.actions.title' })
    ).toBeInTheDocument();

    await user.click(
      within(mobile).getByRole('button', { name: 'Features.dashboard.products.actions.title' })
    );
    const dialog = await screen.findByRole('dialog');
    expect(
      within(dialog).getByText('Features.dashboard.products.actions.title')
    ).toBeInTheDocument();
    expect(
      within(dialog).getByText('Features.dashboard.products.actions.summary:{"count":2}')
    ).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Common.table.exportCsv' }));
    expect(exportCSVMock).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('exports only the filtered mobile view from the catalog actions sheet', async () => {
    const user = userEvent.setup();
    const mixedProducts = [
      makeProduct(1, 'Fries'),
      makeProduct(2, 'Burger'),
      makeProduct(3, 'Archived Wrap', { available: false }),
    ];
    render(
      <ProductsDashboard
        initialProducts={mixedProducts}
        ingredients={[]}
        canManage
      />
    );
    const mobile = getMobile();
    await user.click(within(mobile).getAllByRole('tab')[2]);
    await user.click(
      within(mobile).getByRole('button', { name: 'Features.dashboard.products.actions.title' })
    );
    const dialog = await screen.findByRole('dialog');
    expect(
      within(dialog).getByText('Features.dashboard.products.actions.summary:{"count":1}')
    ).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Common.table.exportCsv' }));

    expect(exportCSVMock).toHaveBeenCalledTimes(1);
    const rows = exportCSVMock.mock.calls[0][0] as Record<string, string>[];
    expect(rows).toHaveLength(1);
    expect(rows[0]['Common.table.columns.name']).toBe('Archived Wrap');
  });
});
