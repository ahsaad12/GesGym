import {
  aggregationFn_sum,
  columnFilteringFeature,
  columnGroupingFeature,
  columnVisibilityFeature,
  createColumnHelper,
  createExpandedRowModel,
  createFilteredRowModel,
  createGroupedRowModel,
  createPaginatedRowModel,
  createSortedRowModel,
  filterFn_includesString,
  globalFilteringFeature,
  rowAggregationFeature,
  rowExpandingFeature,
  rowPaginationFeature,
  rowSortingFeature,
  sortFn_alphanumeric,
  sortFn_basic,
  sortFn_datetime,
  sortFn_text,
  tableFeatures,
  type ColumnDef,
  type RowData,
} from '@tanstack/angular-table';

import type { Balance } from '../utils/money';

/** What the shared table needs to know about a column besides its data. */
export interface DataTableColumnMeta {
  /** Put on the column's cells, such as "number". */
  class?: string;
  /** The words shown for a stored value, such as "Cash" for "cash". */
  text?: (value: string) => string;
  /** The words for a group of rows with this value, when they differ from `text`. */
  groupText?: (value: string) => string;
  /** The text for the total of a group that the API counted. */
  serverTotal?: (totals: Record<string, Balance | undefined>) => string;
}

export const features = tableFeatures({
  columnMeta: {} as DataTableColumnMeta,
  // features first, then the slots that depend on them
  columnFilteringFeature,
  globalFilteringFeature,
  rowSortingFeature,
  rowPaginationFeature,
  columnVisibilityFeature,
  columnGroupingFeature,
  rowExpandingFeature,
  rowAggregationFeature,
  filteredRowModel: createFilteredRowModel(),
  groupedRowModel: createGroupedRowModel(),
  expandedRowModel: createExpandedRowModel(),
  sortedRowModel: createSortedRowModel(),
  paginatedRowModel: createPaginatedRowModel(),
  filterFns: {
    includesString: filterFn_includesString,
    equalsText: (
      row: { getValue: (columnId: string) => unknown },
      columnId: string,
      selected: string,
    ) => String(row.getValue(columnId) ?? '') === selected,
  },
  aggregationFns: { sum: aggregationFn_sum },
  sortFns: {
    alphanumeric: sortFn_alphanumeric,
    basic: sortFn_basic,
    datetime: sortFn_datetime,
    text: sortFn_text,
  },
});

export type DataTableFeatures = typeof features;

// Every column has its own type of value.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type DataTableColumn<TData extends RowData> = ColumnDef<DataTableFeatures, TData, any>;

export const createDataTableColumnHelper = <TData extends RowData>() =>
  createColumnHelper<DataTableFeatures, TData>();
