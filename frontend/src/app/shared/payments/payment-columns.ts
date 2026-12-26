import { I18nService } from '@core/i18n/i18n.service';
import { mixedAmountColumn } from '@shared/data-table/amount-column';
import {
  DataTableColumn,
  createDataTableColumnHelper,
} from '@shared/data-table/data-table-features';
import { conversion } from './conversion';
import { Payment, PaymentMethod } from './payment.types';

type ListedPayment = Pick<
  Payment,
  | 'plan_name'
  | 'amount'
  | 'currency'
  | 'paid_amount'
  | 'paid_currency'
  | 'exchange_rate'
  | 'method'
  | 'paid_on'
> &
  Partial<Pick<Payment, 'recorded_by'>>;

/** The columns of a short list of payments, by id, for a page to choose from. */
export function paymentColumns<TData extends ListedPayment = Payment>(i18n: I18nService) {
  const column = createDataTableColumnHelper<TData>();
  const t = i18n.texts();
  const amount = (note?: (payment: TData) => string): DataTableColumn<TData> =>
    mixedAmountColumn<TData>(
      'amount',
      t.amount,
      ({ paid_amount, paid_currency }) => ({ amount: paid_amount, currency: paid_currency }),
      note,
    );
  return {
    /** Grouped by month. */
    paidOn: column.accessor(({ paid_on }) => paid_on, {
      id: 'paid_on',
      header: t.date,
      meta: { groupText: (month) => i18n.month(month) },
      enableGlobalFilter: false,
      getGroupingValue: ({ paid_on }) => paid_on.slice(0, 7),
      cell: (info) => i18n.day(info.getValue()),
    }),
    plan: column.accessor(({ plan_name }) => plan_name, {
      id: 'plan_name',
      header: t.plan,
      meta: { class: 'wrap' },
    }),
    method: column.accessor(({ method }) => method, {
      id: 'method',
      header: t.method,
      meta: { text: (value) => t.methods[value as PaymentMethod] },
      cell: (info) => t.methods[info.getValue()],
    }),
    recordedBy: column.accessor((payment) => payment.recorded_by, {
      id: 'recorded_by',
      header: t.recordedBy,
      meta: { class: 'wrap' },
    }),
    amount: amount(),
    /** Also says what a payment in the other currency was worth. */
    convertedAmount: amount((payment) => conversion(t, payment)),
  };
}
