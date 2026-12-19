import type { RowData } from '@tanstack/react-table';
import type { DataTableColumnDef } from '@/modules/core/components/data-table-features';

import { useMemo, useState } from 'react';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('next-intl', () => ({
  useTranslations: (namespace?: string) => (key: string, values?: Record<string, unknown>) => {
    const full = namespace ? `${namespace}.${key}` : key;
    return values ? `${full}:${JSON.stringify(values)}` : full;
  },
}));

import {
  DirectoryTableEmptyState,
  DirectoryTableGrid,
  DirectoryTablePagination,
  DirectoryTableToolbar,
  useDirectoryTable,
} from '@/modules/core/components/data-table';
import { createColumns as createCustomerColumns } from '@/modules/dashboard/components/customers-columns';
import { createColumns as createProductColumns } from '@/modules/dashboard/components/products-columns';
import en from '@/messages/en.json';
import es from '@/messages/es.json';

type Messages = typeof es;

function translate(source: object, key: string): string {
  const value = key
    .split('.')
    .reduce<unknown>((current, part) => (current as Record<string, unknown>)[part], source);
  if (typeof value !== 'string') throw new Error(`Missing message: ${key}`);
  return value;
}

function dashboardTranslator(source: Messages) {
  return (key: string) => translate(source.Features.dashboard, key);
}

function tableTranslator(source: Messages) {
  return (key: string) => translate(source.Common.table, key);
}

function ToolbarHarness<TData extends RowData>({
  columns,
}: {
  columns: DataTableColumnDef<TData>[];
}) {
  const table = useDirectoryTable({ columns, data: [] });
  return <DirectoryTableToolbar table={table} />;
}

type SampleRow = { id: number; name: string; code: string };

const sampleRows: SampleRow[] = Array.from({ length: 12 }, (_, index) => ({
  id: index + 1,
  name: `Row ${String(index + 1).padStart(2, '0')}`,
  code: `C${String(index + 1).padStart(2, '0')}`,
}));

function SharedTableHarness() {
  const [query, setQuery] = useState('');
  const columns = useMemo<DataTableColumnDef<SampleRow>[]>(
    () => [
      {
        accessorKey: 'name',
        meta: { label: 'Name' },
        header: 'Name',
        cell: ({ row }) => row.getValue('name'),
      },
      {
        accessorKey: 'code',
        meta: { label: 'Code' },
        header: 'Code',
        cell: ({ row }) => row.getValue('code'),
      },
    ],
    []
  );
  const filteredRows = useMemo(
    () => sampleRows.filter((row) => row.name.toLowerCase().includes(query.trim().toLowerCase())),
    [query]
  );
  const table = useDirectoryTable({ columns, data: filteredRows });

  return (
    <div>
      <DirectoryTableToolbar
        table={table}
        layout="card"
        search={{
          value: query,
          onChange: setQuery,
          placeholder: 'Search',
        }}
      />
      {filteredRows.length === 0 ? (
        <DirectoryTableEmptyState message="No matching rows" />
      ) : (
        <>
          <DirectoryTableGrid table={table} />
          <DirectoryTablePagination
            table={table}
            pageInfo={`Page ${table.page} of ${table.totalPages}. ${table.totalRows} rows`}
          />
        </>
      )}
    </div>
  );
}

describe('shared directory table', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it.each([
    ['en', en],
    ['es', es],
  ])('maps product and customer columns to localized %s visibility labels', (_, messages) => {
    const productColumns = createProductColumns(vi.fn(), tableTranslator(messages));
    const customerColumns = createCustomerColumns(
      dashboardTranslator(messages),
      tableTranslator(messages)
    );

    expect(productColumns.map((column) => column.meta?.label)).toEqual([
      translate(messages.Common.table, 'columns.name'),
      translate(messages.Common.table, 'columns.description'),
      translate(messages.Common.table, 'columns.price'),
      translate(messages.Common.table, 'columns.ingredients'),
      translate(messages.Common.table, 'columns.status'),
      translate(messages.Common.table, 'columns.actions'),
    ]);
    expect(customerColumns.map((column) => column.meta?.label)).toEqual([
      translate(messages.Features.dashboard, 'customers.table.columns.name'),
      translate(messages.Features.dashboard, 'customers.table.columns.phone'),
      translate(messages.Features.dashboard, 'customers.table.columns.address'),
      translate(messages.Features.dashboard, 'customers.table.columns.notes'),
      translate(messages.Common.table, 'columns.actions'),
    ]);
  });

  it('renders localized product visibility labels from column metadata', async () => {
    const user = userEvent.setup();
    const tTable = tableTranslator(es);
    const columns = createProductColumns(vi.fn(), tTable);
    render(<ToolbarHarness columns={columns} />);

    await user.click(screen.getByRole('button', { name: 'Common.table.columnsToggle' }));
    expect(
      await screen.findByRole('menuitemcheckbox', { name: tTable('columns.description') })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('menuitemcheckbox', { name: tTable('columns.ingredients') })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('menuitemcheckbox', { name: tTable('columns.status') })
    ).toBeInTheDocument();
    expect(screen.queryByRole('menuitemcheckbox', { name: 'description' })).not.toBeInTheDocument();
    expect(screen.queryByRole('menuitemcheckbox', { name: 'ingredients' })).not.toBeInTheDocument();
  });

  it('renders localized customer visibility labels from column metadata', async () => {
    const user = userEvent.setup();
    const tTable = tableTranslator(es);
    const tDashboard = dashboardTranslator(es);
    const columns = createCustomerColumns(tDashboard, tTable);
    render(<ToolbarHarness columns={columns} />);

    await user.click(screen.getByRole('button', { name: 'Common.table.columnsToggle' }));
    expect(
      await screen.findByRole('menuitemcheckbox', {
        name: tDashboard('customers.table.columns.name'),
      })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('menuitemcheckbox', {
        name: tDashboard('customers.table.columns.phone'),
      })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('menuitemcheckbox', {
        name: tDashboard('customers.table.columns.address'),
      })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('menuitemcheckbox', {
        name: tDashboard('customers.table.columns.notes'),
      })
    ).toBeInTheDocument();
    expect(screen.queryByRole('menuitemcheckbox', { name: 'phoneNumber' })).not.toBeInTheDocument();
  });

  it('paginates, hides columns by label, resets the page on search, and shows the empty state', async () => {
    const user = userEvent.setup();
    render(<SharedTableHarness />);

    const table = screen.getByRole('table');
    expect(within(table).getByText('Row 01')).toBeInTheDocument();
    expect(within(table).queryByText('Row 11')).not.toBeInTheDocument();
    expect(screen.getByText('Page 1 of 2. 12 rows')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Common.table.previous' })).toBeDisabled();

    await user.click(screen.getByRole('button', { name: 'Common.table.next' }));
    expect(within(table).getByText('Row 11')).toBeInTheDocument();
    expect(within(table).queryByText('Row 01')).not.toBeInTheDocument();
    expect(screen.getByText('Page 2 of 2. 12 rows')).toBeInTheDocument();

    const search = screen.getByRole('searchbox', { name: 'Search' });
    await user.type(search, 'Row 0');
    expect(screen.getByText('Page 1 of 1. 9 rows')).toBeInTheDocument();
    expect(within(screen.getByRole('table')).getByText('Row 01')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Common.table.columnsToggle' }));
    await user.click(
      await screen.findByRole('menuitemcheckbox', {
        name: 'Code',
      })
    );
    expect(
      within(screen.getByRole('table')).queryByRole('columnheader', { name: 'Code' })
    ).not.toBeInTheDocument();
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('menu')).not.toBeInTheDocument());

    await user.clear(search);
    await user.type(search, 'missing');
    expect(screen.getByText('No matching rows')).toBeInTheDocument();
  });
});
