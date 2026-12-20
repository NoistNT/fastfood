'use client';

import type {
  ColumnVisibilityState,
  PaginationState,
  RowData,
  SortingState,
} from '@tanstack/react-table';
import type { DataTableColumnDef } from '@/modules/core/components/data-table-features';
import type { ReactNode } from 'react';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { flexRender, useTable } from '@tanstack/react-table';
import { Download, Search } from 'lucide-react';

import { dataTableFeatures } from '@/modules/core/components/data-table-features';
import { Button } from '@/modules/core/ui/button';
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from '@/modules/core/ui/dropdown-menu';
import { Input } from '@/modules/core/ui/input';
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/modules/core/ui/table';
import { exportToCSV } from '@/lib/utils';

export interface DirectoryTableHeader {
  id: string;
  cells: {
    id: string;
    placeholder: boolean;
    content: ReactNode;
    sort?: 'ascending' | 'descending' | 'none';
  }[];
}

export interface DirectoryTableRow<TData extends RowData> {
  id: string;
  original: TData;
  cells: {
    id: string;
    content: ReactNode;
  }[];
}

export interface DirectoryTableColumnToggle {
  id: string;
  label: string;
  isVisible: boolean;
  setVisible: (visible: boolean) => void;
}

export interface DirectoryTableModel<TData extends RowData> {
  headerGroups: DirectoryTableHeader[];
  rows: DirectoryTableRow<TData>[];
  hideableColumns: DirectoryTableColumnToggle[];
  totalRows: number;
  page: number;
  totalPages: number;
  canPreviousPage: boolean;
  canNextPage: boolean;
  previousPage: () => void;
  nextPage: () => void;
  resetPage: () => void;
}

interface UseDirectoryTableOptions<TData extends RowData> {
  columns: DataTableColumnDef<TData>[];
  data: TData[];
}

export function useDirectoryTable<TData extends RowData>({
  columns,
  data,
}: UseDirectoryTableOptions<TData>): DirectoryTableModel<TData> {
  const [sorting, setSorting] = useState<SortingState>([]);
  const [columnVisibility, setColumnVisibility] = useState<ColumnVisibilityState>({});
  const [pagination, setPagination] = useState<PaginationState>({
    pageIndex: 0,
    pageSize: 10,
  });

  const table = useTable({
    features: dataTableFeatures,
    data,
    columns,
    state: {
      sorting,
      columnVisibility,
      pagination,
    },
    onSortingChange: setSorting,
    onColumnVisibilityChange: setColumnVisibility,
    onPaginationChange: setPagination,
  });

  const totalPages = Math.max(table.getPageCount(), 1);

  const headerGroups: DirectoryTableHeader[] = table.getHeaderGroups().map((headerGroup) => ({
    id: headerGroup.id,
    cells: headerGroup.headers.map((header) => {
      const sorted = header.column.getIsSorted();
      const sort = header.column.getCanSort()
        ? sorted === 'asc'
          ? 'ascending'
          : sorted === 'desc'
            ? 'descending'
            : 'none'
        : undefined;
      return {
        id: header.id,
        placeholder: header.isPlaceholder,
        sort,
        content: header.isPlaceholder
          ? null
          : flexRender(header.column.columnDef.header, header.getContext()),
      };
    }),
  }));

  const rows: DirectoryTableRow<TData>[] = table.getRowModel().rows.map((row) => ({
    id: row.id,
    original: row.original,
    cells: row.getVisibleCells().map((cell) => ({
      id: cell.id,
      content: flexRender(cell.column.columnDef.cell, cell.getContext()),
    })),
  }));

  const hideableColumns: DirectoryTableColumnToggle[] = table
    .getAllColumns()
    .flatMap((column): DirectoryTableColumnToggle[] => {
      const label = column.columnDef.meta?.label;
      if (!column.getCanHide() || !label) return [];
      return [
        {
          id: column.id,
          label,
          isVisible: column.getIsVisible(),
          setVisible: (visible) => column.toggleVisibility(visible),
        },
      ];
    });

  return {
    headerGroups,
    rows,
    hideableColumns,
    totalRows: data.length,
    page: pagination.pageIndex + 1,
    totalPages,
    canPreviousPage: table.getCanPreviousPage(),
    canNextPage: table.getCanNextPage(),
    previousPage: () => table.previousPage(),
    nextPage: () => table.nextPage(),
    resetPage: () =>
      setPagination((previous) =>
        previous.pageIndex === 0 ? previous : { ...previous, pageIndex: 0 }
      ),
  };
}

interface DirectoryTableGridProps<TData extends RowData> {
  table: DirectoryTableModel<TData>;
  label: string;
}

export function DirectoryTableGrid<TData extends RowData>({
  table,
  label,
}: DirectoryTableGridProps<TData>) {
  return (
    <Table>
      <TableCaption className="sr-only">{label}</TableCaption>
      <TableHeader>
        {table.headerGroups.map((headerGroup) => (
          <TableRow key={headerGroup.id}>
            {headerGroup.cells.map((header) => (
              <TableHead
                key={header.id}
                aria-sort={header.sort}
              >
                {header.placeholder ? null : header.content}
              </TableHead>
            ))}
          </TableRow>
        ))}
      </TableHeader>
      <TableBody>
        {table.rows.map((row) => (
          <TableRow key={row.id}>
            {row.cells.map((cell) => (
              <TableCell key={cell.id}>{cell.content}</TableCell>
            ))}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

export interface DirectoryTableSearch {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
}

interface DirectoryTableToolbarProps<TData extends RowData> {
  table: DirectoryTableModel<TData>;
  onExportCSV?: () => void;
  search?: DirectoryTableSearch;
  actions?: ReactNode;
}

export function DirectoryTableToolbar<TData extends RowData>({
  table,
  onExportCSV,
  search,
  actions,
}: DirectoryTableToolbarProps<TData>) {
  const t = useTranslations('Common.table');

  const handleSearchChange = (value: string) => {
    search?.onChange(value);
    table.resetPage();
  };

  return (
    <div
      role={search ? 'search' : undefined}
      className="rounded-xl border bg-card p-3"
    >
      <div className="flex flex-wrap items-center gap-2">
        {search && (
          <div className="relative min-w-0 flex-1 basis-full sm:min-w-56 sm:basis-auto">
            <Search
              className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              type="search"
              value={search.value}
              onChange={(event) => handleSearchChange(event.target.value)}
              placeholder={search.placeholder}
              aria-label={search.placeholder}
              className="pl-8"
            />
          </div>
        )}
        <div className="flex w-full flex-wrap items-center gap-2 sm:ml-auto sm:w-auto">
          {onExportCSV && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onExportCSV}
            >
              <Download
                className="size-4"
                aria-hidden="true"
              />
              {t('exportCsv')}
            </Button>
          )}
          <ColumnVisibilityMenu columns={table.hideableColumns} />
          {actions}
        </div>
      </div>
    </div>
  );
}

function ColumnVisibilityMenu({ columns }: { columns: DirectoryTableColumnToggle[] }) {
  const t = useTranslations('Common.table');

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="outline"
          size="sm"
        >
          {t('columnsToggle')}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {columns.map((column) => (
          <DropdownMenuCheckboxItem
            key={column.id}
            className="capitalize"
            checked={column.isVisible}
            onCheckedChange={(value) => column.setVisible(!!value)}
          >
            {column.label}
          </DropdownMenuCheckboxItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

interface DirectoryTablePaginationProps<TData extends RowData> {
  table: DirectoryTableModel<TData>;
  pageInfo: ReactNode;
}

export function DirectoryTablePagination<TData extends RowData>({
  table,
  pageInfo,
}: DirectoryTablePaginationProps<TData>) {
  const t = useTranslations('Common.table');

  const buttons = (
    <>
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() => table.previousPage()}
        disabled={!table.canPreviousPage}
      >
        {t('previous')}
      </Button>
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() => table.nextPage()}
        disabled={!table.canNextPage}
      >
        {t('next')}
      </Button>
    </>
  );

  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <p
        role="status"
        aria-live="polite"
        className="text-xs text-muted-foreground"
      >
        {pageInfo}
      </p>
      <div className="flex items-center gap-2">{buttons}</div>
    </div>
  );
}

interface DirectoryTableEmptyStateProps {
  message: ReactNode;
  action?: ReactNode;
  icon?: ReactNode;
}

export function DirectoryTableEmptyState({ message, action, icon }: DirectoryTableEmptyStateProps) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed bg-card/50 px-6 py-10 text-center">
      {icon}
      <p
        role="status"
        aria-live="polite"
        className="text-sm text-muted-foreground"
      >
        {message}
      </p>
      {action}
    </div>
  );
}

export function DirectoryPageHeader({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <div>
      <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
      <p className="mt-1 text-sm text-muted-foreground">{description}</p>
    </div>
  );
}

function DirectoryTableCard({ children }: { children: ReactNode }) {
  return <div className="overflow-hidden rounded-xl border bg-card">{children}</div>;
}

interface DirectoryTableSurfaceProps<TData extends RowData> {
  table: DirectoryTableModel<TData>;
  label: string;
  pageInfo: ReactNode;
  emptyState: ReactNode;
  renderMobileRow: (row: TData) => ReactNode;
}

export function DirectoryTableSurface<TData extends RowData>({
  table,
  label,
  pageInfo,
  emptyState,
  renderMobileRow,
}: DirectoryTableSurfaceProps<TData>) {
  if (table.totalRows === 0) return emptyState;

  return (
    <>
      <DirectoryTableCard>
        <div className="hidden xl:block">
          <DirectoryTableGrid
            table={table}
            label={label}
          />
        </div>
        <ul className="divide-y xl:hidden">
          {table.rows.map((row) => (
            <li
              key={row.id}
              className="space-y-3 p-4"
            >
              {renderMobileRow(row.original)}
            </li>
          ))}
        </ul>
      </DirectoryTableCard>
      <DirectoryTablePagination
        table={table}
        pageInfo={pageInfo}
      />
    </>
  );
}

function getColumnExportValue<TData extends RowData>(
  column: DataTableColumnDef<TData>
): ((row: TData) => unknown) | undefined {
  if (column.meta.exportValue) return column.meta.exportValue;
  if (!('accessorKey' in column)) return undefined;
  const accessorKey = String(column.accessorKey);
  return (row) => (row as Record<string, unknown>)[accessorKey];
}

export function exportDirectoryCSV<TData extends RowData>({
  rows,
  filename,
  columns,
}: {
  rows: TData[];
  filename: string;
  columns: DataTableColumnDef<TData>[];
}) {
  if (rows.length === 0) return;

  const exportColumns = columns.flatMap((column) => {
    const value = getColumnExportValue(column);
    if (!value) return [];
    return [{ header: column.meta.label, value }];
  });

  const headers = exportColumns.map((column) => column.header);
  const mappedRows = rows.map((row) => {
    const record: Record<string, string> = {};
    for (const column of exportColumns) {
      const value = column.value(row);
      record[column.header] = value === null || value === undefined ? '' : String(value);
    }
    return record;
  });

  exportToCSV(mappedRows, filename, headers);
}
