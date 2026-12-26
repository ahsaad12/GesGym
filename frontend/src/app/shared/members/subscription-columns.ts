import { flexRenderComponent } from '@tanstack/angular-table';

import { I18nService } from '@core/i18n/i18n.service';
import { mixedAmountColumn } from '@shared/data-table/amount-column';
import {
  DataTableColumn,
  createDataTableColumnHelper,
} from '@shared/data-table/data-table-features';
import { Subscription, amountDue } from '@shared/payments/payment.types';
import { DateRangeComponent, PlanCellComponent } from './subscription-cells.component';
import { SubscriptionStatusComponent } from './subscription-status.component';

const column = createDataTableColumnHelper<Subscription>();

/** The columns of one member's subscriptions that everyone may see. */
export function subscriptionColumns(
  i18n: I18nService,
  linked = false,
): DataTableColumn<Subscription>[] {
  const t = i18n.texts();
  return [
    column.accessor('plan_name', {
      header: t.plan,
      meta: { class: 'wrap' },
      cell: ({ row: { original } }) =>
        flexRenderComponent(PlanCellComponent, { inputs: { subscription: original, linked } }),
    }),
    column.accessor('starts_on', {
      header: t.dates,
      enableGlobalFilter: false,
      cell: ({ row: { original } }) =>
        flexRenderComponent(DateRangeComponent, {
          inputs: { from: original.starts_on, to: original.ends_on },
        }),
    }),
    column.accessor('status', {
      header: t.status,
      meta: { text: (value) => t.statuses[value as Subscription['status']] },
      cell: ({ row: { original } }) =>
        flexRenderComponent(SubscriptionStatusComponent, { inputs: { subscription: original } }),
    }),
  ];
}

/** What one member's subscriptions cost, and what is left to pay. */
export function subscriptionMoneyColumns(
  i18n: I18nService,
  dueLabel: string,
): DataTableColumn<Subscription>[] {
  return [
    mixedAmountColumn<Subscription>('price', i18n.texts().price, ({ price, currency }) => ({
      amount: price,
      currency,
    })),
    mixedAmountColumn<Subscription>('due', dueLabel, (subscription) => ({
      amount: amountDue(subscription),
      currency: subscription.currency,
    })),
  ];
}
