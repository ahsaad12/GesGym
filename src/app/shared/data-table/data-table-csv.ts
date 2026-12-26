import { RowData, Table } from '@tanstack/angular-table';

import { DataTableFeatures } from './data-table-features';

/** Every row matching the search and filters, in the current order, across all pages. */
export function tableToCsv<TData extends RowData>(
  table: Pick<
    Table<DataTableFeatures, TData>,
    'getVisibleLeafColumns' | 'getSortedRowModel'
  >,
): string {
  // Columns without data, such as buttons, are skipped.
  const columns = table.getVisibleLeafColumns().filter((column) => column.accessorFn);
  const header = columns.map(({ id, columnDef }) =>
    toCell(typeof columnDef.header === 'string' ? columnDef.header : id),
  );
  // When grouped, export the records, not the group headers.
  const rows = table
    .getSortedRowModel()
    .flatRows.filter((row) => !row.getIsGrouped())
    .map((row) =>
      columns.map(({ id, columnDef }) => {
        const value = row.getValue(id);
        const text = columnDef.meta?.text;
        return toCell(text && value != null ? text(String(value)) : value);
      }),
    );
  return [header, ...rows].map((cells) => cells.join(',')).join('\r\n');
}

export function downloadCsv(csv: string, fileName: string): void {
  // The mark at the start makes Excel read Arabic correctly.
  const url = URL.createObjectURL(new Blob(['\ufeff', csv], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = `${fileName}.csv`;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function toCell(value: unknown): string {
  if (value == null) return '';
  if (typeof value === 'number') return String(value);
  let text = String(value);
  // Stops spreadsheets from running text that a user typed as a formula.
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}
