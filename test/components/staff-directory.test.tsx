import type { StaffRow } from '@/modules/staff/staff';
import type * as UtilsModule from '@/lib/utils';

import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { exportCSVMock, refreshMock } = vi.hoisted(() => ({
  exportCSVMock: vi.fn(),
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

import { StaffDirectory } from '@/modules/dashboard/components/staff-directory';

function makeStaff(index: number): StaffRow {
  const suffix = String(index).padStart(2, '0');
  return {
    id: `staff-${suffix}`,
    name: `Staff ${suffix}`,
    email: `staff${suffix}@example.com`,
    role: index === 5 ? 'delivery' : index === 1 ? 'admin' : 'staff',
    active: index !== 6,
    lastLoginAt: null,
    createdAt: new Date('2026-01-01T00:00:00Z'),
  };
}

const staffRows = Array.from({ length: 12 }, (_, index) => makeStaff(index + 1));

describe('StaffDirectory', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('searches, paginates, reports counts, and exposes shared directory controls', async () => {
    const user = userEvent.setup();
    render(
      <StaffDirectory
        initialStaff={staffRows}
        currentUserId="current-user"
      />
    );

    expect(
      screen.getByRole('heading', { name: 'Features.dashboard.staff.title' })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('searchbox', { name: 'Features.dashboard.staff.search.placeholder' })
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Common.table.exportCsv' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Common.table.columnsToggle' })).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Features.dashboard.staff.addStaff' })
    ).toBeInTheDocument();
    expect(within(screen.getByRole('table')).queryByText('Staff 11')).not.toBeInTheDocument();
    expect(
      screen.getByText('Features.dashboard.staff.pageInfo:{"page":1,"totalPages":2,"total":12}')
    ).toBeInTheDocument();

    await user.click(screen.getAllByRole('button', { name: 'Common.table.next' })[0]);
    expect(within(screen.getByRole('table')).getByText('Staff 11')).toBeInTheDocument();

    const search = screen.getByRole('searchbox', {
      name: 'Features.dashboard.staff.search.placeholder',
    });
    fireEvent.change(search, { target: { value: 'delivery' } });
    expect(within(screen.getByRole('table')).getByText('Staff 05')).toBeInTheDocument();
    expect(within(screen.getByRole('table')).queryByText('Staff 11')).not.toBeInTheDocument();
    expect(
      screen.getByText('Features.dashboard.staff.pageInfo:{"page":1,"totalPages":1,"total":1}')
    ).toBeInTheDocument();

    fireEvent.change(search, { target: { value: 'staff02@example.com' } });
    expect(within(screen.getByRole('table')).getByText('Staff 02')).toBeInTheDocument();

    fireEvent.change(search, { target: { value: 'missing person' } });
    expect(screen.getByText('Features.dashboard.staff.noResults')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Features.dashboard.staff.search.clear' }));
    expect(search).toHaveValue('');
    expect(
      screen.getByText('Features.dashboard.staff.pageInfo:{"page":1,"totalPages":2,"total":12}')
    ).toBeInTheDocument();
  });

  it('maps CSV export columns to localized user-facing headers and values', async () => {
    const user = userEvent.setup();
    render(
      <StaffDirectory
        initialStaff={staffRows}
        currentUserId="current-user"
      />
    );

    await user.click(screen.getByRole('button', { name: 'Common.table.exportCsv' }));
    expect(exportCSVMock).toHaveBeenCalledWith(expect.any(Array), 'staff.csv', [
      'Features.dashboard.staff.columns.name',
      'Features.dashboard.staff.columns.email',
      'Features.dashboard.staff.columns.role',
      'Features.dashboard.staff.columns.active',
      'Features.dashboard.staff.columns.lastLogin',
    ]);
    const [rows, filename] = exportCSVMock.mock.calls[0];
    expect(filename).toBe('staff.csv');
    expect(rows).toHaveLength(12);
    expect(rows[0]).toEqual({
      'Features.dashboard.staff.columns.name': 'Staff 01',
      'Features.dashboard.staff.columns.email': 'staff01@example.com',
      'Features.dashboard.staff.columns.role': 'Features.dashboard.staff.form.roleAdmin',
      'Features.dashboard.staff.columns.active': 'Features.dashboard.staff.active',
      'Features.dashboard.staff.columns.lastLogin': 'Features.dashboard.staff.never',
    });
    expect(rows[0]).not.toHaveProperty('id');
    expect(rows[0]).not.toHaveProperty('createdAt');
  });

  it('sorts columns with aria-sort and hides actions from column visibility', async () => {
    const user = userEvent.setup();
    render(
      <StaffDirectory
        initialStaff={[...staffRows].reverse().slice(0, 3)}
        currentUserId="current-user"
      />
    );

    const table = screen.getByRole('table');
    await user.click(
      within(table).getByRole('button', { name: 'Features.dashboard.staff.columns.name' })
    );
    expect(
      within(table).getByRole('columnheader', { name: 'Features.dashboard.staff.columns.name' })
    ).toHaveAttribute('aria-sort', 'ascending');

    await user.click(screen.getByRole('button', { name: 'Common.table.columnsToggle' }));
    expect(
      await screen.findByRole('menuitemcheckbox', {
        name: 'Features.dashboard.staff.columns.name',
      })
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('menuitemcheckbox', {
        name: 'Features.dashboard.staff.columns.actions',
      })
    ).not.toBeInTheDocument();
    await waitFor(() =>
      expect(
        screen.getByRole('menuitemcheckbox', {
          name: 'Features.dashboard.staff.columns.active',
        })
      ).toBeInTheDocument()
    );
  });
});
