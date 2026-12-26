import { RowData } from '@tanstack/angular-table';

import { Currency, formatMoney } from '../../core/money';
import { createDataTableColumnHelper } from './data-table-features';

/**
 * A column with the amounts of one currency and their totals. Each currency has its own
 * column, so totals never mix them. Missing and zero amounts stay empty.
 */
export function amountColumn<TData extends RowData>(
  currency: Currency,
  label: string,
  amountOf: (row: TData) => number | undefined,
) {
  const show = (amount: number | undefined) => (amount ? formatMoney(amount, currency) : '');
  return createDataTableColumnHelper<TData>().accessor((row) => amountOf(row) || undefined, {
    id: currency,
    header: `${label} (${currency})`,
    meta: { class: 'number' },
    enableGrouping: false,
    sortFn: 'basic',
    sortUndefined: 'last',
    aggregationFn: 'sum',
    cell: (info) => show(info.getValue()),
    aggregatedCell: (info) => show(info.getValue()),
    footer: ({ table }) =>
      show(
        table
          .getFilteredRowModel()
          .rows.reduce((sum, row) => sum + (row.getValue<number | undefined>(currency) ?? 0), 0),
      ),
  });
}
