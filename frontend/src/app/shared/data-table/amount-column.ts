import { RowData } from '@tanstack/angular-table';

import { Balance, BalancePipe, Currency, formatMoney } from '../utils/money';
import { DataTableColumn, createDataTableColumnHelper } from './data-table-features';

/**
 * A column with the amounts of one currency and their total. Each currency has its own
 * column, so totals never mix them. Missing and zero amounts stay empty.
 *
 * Give the `total` when the API sends only one page of the rows. The API calls the total of a
 * group "amount".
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
    meta: { class: 'number', serverTotal: ({ amount }) => show(amount?.[currency]) },
    sortFn: 'basic',
    sortUndefined: 'last',
    cell: (info) => show(info.getValue()),
    aggregationFn: 'sum',
    aggregatedCell: (info) => show(Number(info.getValue())),
    footer: ({ table }) =>
      show(
        total ??
          table
            .getFilteredRowModel()
            .rows.reduce((sum, row) => sum + (row.getValue<number | undefined>(currency) ?? 0), 0),
      ),
  });
}

const balance = new BalancePipe();

/**
 * One column for amounts in both currencies, for tables without room for two. A group shows
 * the total of each currency, which the API calls by the `id` of the column. Amounts in different currencies cannot be sorted.
 */
export function mixedAmountColumn<TData extends RowData>(
  id: string,
  header: string,
  amountOf: (row: TData) => { amount: number; currency: Currency },
  note: (row: TData) => string = () => '',
): DataTableColumn<TData> {
  return createDataTableColumnHelper<TData>().accessor(
    (row) => {
      const { amount, currency } = amountOf(row);
      return `${amount} ${currency}`;
    },
    {
      id,
      header,
      meta: { class: 'number', serverTotal: ({ [id]: total }) => (total ? balance.transform(total) : '') },
      enableSorting: false,
      enableGlobalFilter: false,
      cell: ({ row: { original } }) => {
        const { amount, currency } = amountOf(original);
        return `${formatMoney(amount, currency)} ${note(original)}`.trim();
      },
      // Counted below, from the records of all groups inside this one.
      aggregationFn: { aggregate: () => undefined },
      aggregatedCell: ({ row }) => {
        const total: Balance = { USD: 0, LBP: 0 };
        for (const leaf of row.getLeafRows()) {
          if (leaf.getIsGrouped()) continue;
          const { amount, currency } = amountOf(leaf.original);
          total[currency] += amount;
        }
        return balance.transform(total);
      },
    },
  );
}
