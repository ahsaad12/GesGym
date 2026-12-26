import {
  columnFilteringFeature,
  columnVisibilityFeature,
  createColumnHelper,
  createFilteredRowModel,
  createPaginatedRowModel,
  createSortedRowModel,
  filterFn_includesString,
  globalFilteringFeature,
  rowPaginationFeature,
  rowSortingFeature,
  sortFn_alphanumeric,
  sortFn_basic,
  sortFn_datetime,
  sortFn_text,
  tableFeatures,
  type RowData,
} from '@tanstack/angular-table';

/** What the shared table needs to know about a column besides its data. */
export interface DataTableColumnMeta {
  /** Put on the column's cells, such as "number". */
  class?: string;
  /** The words shown for a stored value, such as "Cash" for "cash". */
  text?: (value: string) => string;
}

export const features = tableFeatures({
  columnMeta: {} as DataTableColumnMeta,
  // features first, then the slots that depend on them
  columnFilteringFeature,
  globalFilteringFeature,
  rowSortingFeature,
  rowPaginationFeature,
  columnVisibilityFeature,
  filteredRowModel: createFilteredRowModel(),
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
  sortFns: {
    alphanumeric: sortFn_alphanumeric,
    basic: sortFn_basic,
    datetime: sortFn_datetime,
    text: sortFn_text,
  },
});

export type DataTableFeatures = typeof features;

export const createDataTableColumnHelper = <TData extends RowData>() =>
  createColumnHelper<DataTableFeatures, TData>();
