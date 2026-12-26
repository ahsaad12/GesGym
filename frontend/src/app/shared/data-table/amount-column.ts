import { RowData } from '@tanstack/angular-table';

import { Currency, formatMoney } from '../utils/money';
import { createDataTableColumnHelper } from './data-table-features';

/**
 * A column with the amounts of one currency and their total. Each currency has its own
 * column, so totals never mix them. Missing and zero amounts stay empty.
 *
 * Give the `total` when the API sends only one page of the rows.
 */
export function amountColumn<TData extends RowData>(
  currency: Currency,
  label: string,
  amountOf: (row: TData) => number | undefined,
  total?: number,
) {
  const show = (amount: number | undefined) => (amount ? formatMoney(amount, currency) : '');
  return createDataTableColumnHelper<TData>().accessor((row) => amountOf(row) || undefined, {
    id: currency,
    header: `${label} (${currency})`,
    meta: { class: 'number' },
    sortFn: 'basic',
    sortUndefined: 'last',
    cell: (info) => show(info.getValue()),
    footer: ({ table }) =>
      show(
        total ??
          table
            .getFilteredRowModel()
            .rows.reduce((sum, row) => sum + (row.getValue<number | undefined>(currency) ?? 0), 0),
      ),
  });
}
