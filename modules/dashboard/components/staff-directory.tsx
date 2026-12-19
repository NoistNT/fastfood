'use client';

import type { StaffRow } from '@/modules/staff/staff';

import { useCallback, useMemo, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { SearchX, UserCog } from 'lucide-react';

import {
  DirectoryPageHeader,
  DirectoryTableCard,
  DirectoryTableEmptyState,
  DirectoryTableGrid,
  DirectoryTablePagination,
  DirectoryTableToolbar,
  exportDirectoryCSV,
  useDirectoryTable,
} from '@/modules/core/components/data-table';
import { Button } from '@/modules/core/ui/button';
import { Badge } from '@/modules/core/ui/badge';
import { formatDate } from '@/lib/dates';
import { StaffAddButton } from '@/modules/dashboard/components/staff-add-button';
import { StaffRowActions } from '@/modules/dashboard/components/staff-row-actions';
import { createColumns } from '@/modules/dashboard/components/staff-columns';
import { UserRoleBadge } from '@/modules/dashboard/components/user-role-badge';

interface StaffDirectoryProps {
  initialStaff: StaffRow[];
  currentUserId: string;
}

export function StaffDirectory({ initialStaff, currentUserId }: StaffDirectoryProps) {
  const t = useTranslations('Features.dashboard.staff');
  const tTable = useTranslations('Common.table');
  const locale = useLocale();
  const [search, setSearch] = useState('');

  const roleLabel = useCallback(
    (role: string | null) => {
      if (!role) return '—';
      if (role === 'admin') return t('form.roleAdmin');
      if (role === 'staff') return t('form.roleStaff');
      if (role === 'delivery') return t('form.roleDelivery');
      return role;
    },
    [t]
  );

  const filteredStaff = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return initialStaff;
    return initialStaff.filter((member) => {
      const haystack = [
        member.name,
        member.email ?? '',
        member.role ?? '',
        member.role ? roleLabel(member.role) : '',
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(query);
    });
  }, [initialStaff, search, roleLabel]);

  const columns = useMemo(
    () =>
      createColumns({
        tStaff: t,
        tTable,
        locale,
        currentUserId,
      }),
    [t, tTable, locale, currentUserId]
  );
  const table = useDirectoryTable({ columns, data: filteredStaff });

  const clearSearch = () => {
    setSearch('');
    table.resetPage();
  };

  const handleExportCSV = () => {
    exportDirectoryCSV({
      rows: filteredStaff,
      filename: 'staff.csv',
      columns: [
        { header: t('columns.name'), value: (member) => member.name },
        { header: t('columns.email'), value: (member) => member.email },
        {
          header: t('columns.role'),
          value: (member) => (member.role ? roleLabel(member.role) : ''),
        },
        {
          header: t('columns.active'),
          value: (member) => (member.active ? t('active') : t('inactive')),
        },
        {
          header: t('columns.lastLogin'),
          value: (member) =>
            member.lastLoginAt ? formatDate(new Date(member.lastLoginAt), { locale }) : t('never'),
        },
      ],
    });
  };

  return (
    <div className="space-y-6">
      <DirectoryPageHeader
        title={t('title')}
        description={t('description')}
      />

      <DirectoryTableToolbar
        table={table}
        search={{
          value: search,
          onChange: setSearch,
          placeholder: t('search.placeholder'),
        }}
        onExportCSV={handleExportCSV}
        actions={<StaffAddButton />}
      />

      {filteredStaff.length === 0 ? (
        initialStaff.length === 0 ? (
          <DirectoryTableEmptyState
            variant="dashed"
            icon={
              <UserCog
                className="size-8 text-muted-foreground"
                aria-hidden="true"
              />
            }
            message={t('empty')}
            action={<StaffAddButton variant="outline" />}
          />
        ) : (
          <DirectoryTableEmptyState
            variant="dashed"
            icon={
              <SearchX
                className="size-8 text-muted-foreground"
                aria-hidden="true"
              />
            }
            message={t('noResults')}
            action={
              <div className="flex flex-wrap items-center justify-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={clearSearch}
                >
                  {t('search.clear')}
                </Button>
                <StaffAddButton variant="outline" />
              </div>
            }
          />
        )
      ) : (
        <>
          <DirectoryTableCard>
            <div className="hidden xl:block">
              <DirectoryTableGrid
                table={table}
                label={t('title')}
              />
            </div>

            <ul className="divide-y xl:hidden">
              {table.rows.map((row) => {
                const member = row.original;
                return (
                  <li
                    key={member.id}
                    className="space-y-3 p-4"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-medium">{member.name}</p>
                        <p className="truncate text-xs text-muted-foreground">{member.email}</p>
                      </div>
                      <StaffRowActions
                        staff={member}
                        currentUserId={currentUserId}
                      />
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {member.role ? (
                        <UserRoleBadge role={member.role} />
                      ) : (
                        <span className="text-sm text-muted-foreground">—</span>
                      )}
                      <Badge variant={member.active ? 'success' : 'secondary'}>
                        {member.active ? t('active') : t('inactive')}
                      </Badge>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {t('columns.lastLogin')}:{' '}
                      {member.lastLoginAt
                        ? formatDate(new Date(member.lastLoginAt), { locale })
                        : t('never')}
                    </p>
                  </li>
                );
              })}
            </ul>
          </DirectoryTableCard>

          <DirectoryTablePagination
            table={table}
            pageInfo={t('pageInfo', {
              page: table.page,
              totalPages: table.totalPages,
              total: table.totalRows,
            })}
          />
        </>
      )}
    </div>
  );
}
