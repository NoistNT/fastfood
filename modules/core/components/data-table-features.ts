import type { ColumnDef, RowData } from '@tanstack/react-table';

import {
  columnVisibilityFeature,
  createPaginatedRowModel,
  createSortedRowModel,
  rowPaginationFeature,
  rowSortingFeature,
  sortFn_alphanumeric,
  sortFn_basic,
  sortFn_datetime,
  sortFn_text,
  tableFeatures,
} from '@tanstack/react-table';

export type DataTableCSVValue = string | number | boolean | null | undefined;

export interface DataTableColumnMeta<TData extends RowData = RowData> {
  label: string;
  exportValue?(row: TData): DataTableCSVValue;
}

export const dataTableFeatures = tableFeatures({
  columnVisibilityFeature,
  columnMeta: {} as DataTableColumnMeta,
  paginatedRowModel: createPaginatedRowModel(),
  rowPaginationFeature,
  rowSortingFeature,
  sortedRowModel: createSortedRowModel(),
  sortFns: {
    alphanumeric: sortFn_alphanumeric,
    basic: sortFn_basic,
    datetime: sortFn_datetime,
    text: sortFn_text,
  },
});

export type DataTableFeatures = typeof dataTableFeatures;

type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;

export type DataTableColumnDef<TData extends RowData> = DistributiveOmit<
  ColumnDef<DataTableFeatures, TData>,
  'meta'
> & {
  meta: DataTableColumnMeta<TData>;
};
