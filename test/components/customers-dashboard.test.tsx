import type { CustomerRow } from '@/modules/customers/types';
import type * as UtilsModule from '@/lib/utils';

import { fireEvent, render, screen, within } from '@testing-library/react';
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

vi.mock('@/modules/core/hooks/use-toast', () => ({ toast: vi.fn() }));

vi.mock('@/lib/utils', async (importOriginal) => {
  const actual = await importOriginal<typeof UtilsModule>();
  return { ...actual, exportToCSV: exportCSVMock };
});

import { CustomersDashboard } from '@/modules/dashboard/components/customers-dashboard';

function makeCustomer(index: number): CustomerRow {
  const suffix = String(index).padStart(2, '0');
  return {
    id: `customer-${suffix}`,
    name: `Customer ${suffix}`,
    phoneNumber: `+54 9 11 0000-00${suffix}`,
    addresses: [
      {
        id: `address-${suffix}`,
        address: index === 2 ? 'Calle Falsa 123' : `Av. Example ${index}`,
        directions: index === 2 ? 'Ring twice at the green gate' : '',
        isDefault: true,
      },
    ],
    createdAt: new Date('2026-01-01T00:00:00Z'),
    updatedAt: new Date('2026-01-01T00:00:00Z'),
  };
}

const customers = Array.from({ length: 12 }, (_, index) => makeCustomer(index + 1));

describe('CustomersDashboard', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('paginates the client directory and reports the page and customer count', async () => {
    const user = userEvent.setup();
    render(<CustomersDashboard initialCustomers={customers} />);

    expect(
      screen.getByRole('heading', { name: 'Features.dashboard.customers.title' })
    ).toBeVisible();
    expect(screen.queryAllByText('Customer 11')).toHaveLength(0);
    expect(
      screen.getByText('Features.dashboard.customers.pageInfo:{"page":1,"totalPages":2,"total":12}')
    ).toBeInTheDocument();

    const previous = screen.getByRole('button', { name: 'Common.table.previous' });
    const next = screen.getByRole('button', { name: 'Common.table.next' });
    expect(previous).toBeDisabled();
    expect(next).toBeEnabled();

    await user.click(next);

    expect(screen.getAllByText('Customer 11').length).toBeGreaterThan(0);
    expect(screen.queryAllByText('Customer 01')).toHaveLength(0);
    expect(
      screen.getByText('Features.dashboard.customers.pageInfo:{"page":2,"totalPages":2,"total":12}')
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Common.table.previous' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Common.table.next' })).toBeDisabled();
  });

  it('filters client-side by normalized phone and notes, resets to page one, and exports the filtered rows', async () => {
    const user = userEvent.setup();
    render(<CustomersDashboard initialCustomers={customers} />);

    await user.click(screen.getByRole('button', { name: 'Common.table.next' }));

    const search = screen.getByRole('searchbox', {
      name: 'Features.dashboard.customers.search.placeholder',
    });
    fireEvent.change(search, { target: { value: '00000002' } });

    expect(screen.getAllByText('Customer 02').length).toBeGreaterThan(0);
    expect(screen.queryAllByText('Customer 11')).toHaveLength(0);
    expect(
      screen.getByText('Features.dashboard.customers.pageInfo:{"page":1,"totalPages":1,"total":1}')
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Common.table.exportCsv' }));
    expect(exportCSVMock).toHaveBeenCalledWith(
      [
        {
          'Features.dashboard.customers.table.columns.name': 'Customer 02',
          'Features.dashboard.customers.table.columns.phone': '+54 9 11 0000-0002',
          'Features.dashboard.customers.table.columns.usualAddress': 'Calle Falsa 123',
          'Features.dashboard.customers.table.columns.directions': 'Ring twice at the green gate',
        },
      ],
      'customers.csv',
      [
        'Features.dashboard.customers.table.columns.name',
        'Features.dashboard.customers.table.columns.phone',
        'Features.dashboard.customers.table.columns.usualAddress',
        'Features.dashboard.customers.table.columns.directions',
      ]
    );

    fireEvent.change(search, { target: { value: 'green gate' } });
    expect(screen.getAllByText('Customer 02').length).toBeGreaterThan(0);
    expect(screen.queryAllByText('Customer 03')).toHaveLength(0);

    fireEvent.change(search, { target: { value: 'No match 2' } });
    expect(screen.getByText('Features.dashboard.customers.noResults')).toBeInTheDocument();

    await user.click(
      screen.getByRole('button', { name: 'Features.dashboard.customers.search.clear' })
    );
    expect(screen.getAllByText('Customer 01').length).toBeGreaterThan(0);
    expect(
      screen.getByText('Features.dashboard.customers.pageInfo:{"page":1,"totalPages":2,"total":12}')
    ).toBeInTheDocument();
  });

  it('keeps the truly-empty state when a search is typed into an empty directory', () => {
    render(<CustomersDashboard initialCustomers={[]} />);
    const search = screen.getByRole('searchbox', {
      name: 'Features.dashboard.customers.search.placeholder',
    });
    fireEvent.change(search, { target: { value: 'anything' } });
    expect(screen.getByText('Features.dashboard.customers.empty')).toBeInTheDocument();
    expect(screen.queryByText('Features.dashboard.customers.noResults')).not.toBeInTheDocument();
  });

  it('shows the empty directory CTA and opens the new customer form from the toolbar', async () => {
    const user = userEvent.setup();
    render(<CustomersDashboard initialCustomers={[]} />);

    expect(screen.getByText('Features.dashboard.customers.empty')).toBeInTheDocument();
    const newButtons = screen.getAllByRole('button', {
      name: 'Features.dashboard.customers.newPerson',
    });
    expect(newButtons).toHaveLength(2);
    expect(newButtons.filter((button) => button.className.includes('bg-primary'))).toHaveLength(1);

    await user.click(newButtons[1]);
    const dialog = await screen.findByRole('dialog');
    expect(
      within(dialog).getByRole('heading', { name: 'Features.dashboard.customers.form.titleCreate' })
    ).toBeInTheDocument();
  });

  it('opens edit and merge dialogs from the row actions for memoized columns', async () => {
    const user = userEvent.setup();
    const { unmount } = render(<CustomersDashboard initialCustomers={customers} />);

    await user.click(
      screen.getAllByRole('button', {
        name: 'Features.dashboard.customers.actionsMenu:{"name":"Customer 01"}',
      })[0]
    );
    await user.click(await screen.findByRole('menuitem', { name: 'Common.actions.edit' }));
    const editDialog = await screen.findByRole('dialog');
    expect(
      within(editDialog).getByRole('heading', {
        name: 'Features.dashboard.customers.form.titleEdit',
      })
    ).toBeInTheDocument();
    unmount();

    render(<CustomersDashboard initialCustomers={customers} />);
    await user.click(
      screen.getAllByRole('button', {
        name: 'Features.dashboard.customers.actionsMenu:{"name":"Customer 01"}',
      })[0]
    );
    await user.click(
      await screen.findByRole('menuitem', { name: 'Features.dashboard.customers.merge.action' })
    );
    const mergeDialog = await screen.findByRole('dialog');
    expect(
      within(mergeDialog).getByRole('heading', {
        name: 'Features.dashboard.customers.merge.title',
      })
    ).toBeInTheDocument();
  });

  it('sorts rows and hides a column from the directory toolbar', async () => {
    const user = userEvent.setup();
    render(<CustomersDashboard initialCustomers={[...customers].reverse()} />);

    await user.click(
      screen.getByRole('button', { name: 'Features.dashboard.customers.table.columns.name' })
    );
    const rows = screen.getAllByRole('row');
    expect(rows[1]).toHaveTextContent('Customer 01');

    await user.click(screen.getByRole('button', { name: 'Common.table.columnsToggle' }));
    expect(
      await screen.findByRole('menuitemcheckbox', {
        name: 'Features.dashboard.customers.table.columns.name',
      })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('menuitemcheckbox', {
        name: 'Features.dashboard.customers.table.columns.usualAddress',
      })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('menuitemcheckbox', {
        name: 'Features.dashboard.customers.table.columns.directions',
      })
    ).toBeInTheDocument();
    expect(screen.queryByRole('menuitemcheckbox', { name: 'phoneNumber' })).not.toBeInTheDocument();
    await user.click(
      screen.getByRole('menuitemcheckbox', {
        name: 'Features.dashboard.customers.table.columns.phone',
      })
    );
    expect(
      screen.queryByRole('button', { name: 'Features.dashboard.customers.table.columns.phone' })
    ).not.toBeInTheDocument();
  });
});
