import { Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { flexRenderComponent } from '@tanstack/angular-table';

import { I18nService } from '@core/i18n/i18n.service';
import { mixedAmountColumn } from '@shared/data-table/amount-column';
import { createDataTableColumnHelper } from '@shared/data-table/data-table-features';
import { DataTableComponent, ServerControl } from '@shared/data-table/data-table.component';
import { EmptyStateComponent } from '@shared/kilo/empty-state.component';
import { MemberLinkComponent } from '@shared/members/member-cells.component';
import { amountDue } from '@shared/payments/payment.types';
import { SubscriptionsStore } from '../subscriptions.store';
import { MemberSubscription, PAYMENT_STATES, STATUSES } from '../subscriptions.types';

/** The edit button of a subscription in the table. */
@Component({
  selector: 'app-edit-subscription-link',
  imports: [RouterLink],
  template: `<a
    class="button secondary"
    [routerLink]="['/subscriptions', id(), 'edit']"
    [attr.aria-label]="i18n.texts().edit + ' ' + name()"
    >{{ i18n.texts().edit }}</a
  >`,
})
export class EditSubscriptionLinkComponent {
  readonly i18n = inject(I18nService);
  readonly id = input.required<number>();
  readonly name = input.required<string>();
}

const column = createDataTableColumnHelper<MemberSubscription>();

/** The subscriptions of all members, the newest first. */
@Component({
  selector: 'app-subscription-list',
  imports: [DataTableComponent, EmptyStateComponent],
  providers: [SubscriptionsStore],
  templateUrl: './subscription-list.component.html',
})
export class SubscriptionListComponent {
  readonly i18n = inject(I18nService);
  readonly store = inject(SubscriptionsStore);

  readonly subscriptionId = (item: MemberSubscription) => String(item.id);
  readonly server = computed<ServerControl>(() => {
    const t = this.i18n.texts();
    return {
      state: this.store.table,
      rowCount: this.store.total(),
      groups: this.store.groups,
      exportUrl: this.store.exportUrl(),
      filters: [
        {
          id: 'status',
          label: t.status,
          options: STATUSES.map((value) => ({ value, text: t.statuses[value] })),
        },
        {
          id: 'plan_id',
          label: t.plan,
          options: this.store.plans().map(({ id, name }) => ({ value: String(id), text: name })),
        },
        {
          id: 'payment',
          label: t.payment,
          options: PAYMENT_STATES.map((value) => ({ value, text: t.paymentStates[value] })),
        },
      ],
    };
  });
  readonly columns = computed(() => {
    const t = this.i18n.texts();
    const day = (info: { getValue: () => string }) => this.i18n.day(info.getValue());
    const month = { class: 'wrap', groupText: (value: string) => this.i18n.month(value) };
    return column.columns([
      column.accessor('member_name', {
        header: t.titles.member,
        meta: { class: 'wrap' },
        cell: ({ row: { original } }) =>
          flexRenderComponent(MemberLinkComponent, {
            inputs: { id: original.member_id, name: original.member_name },
          }),
      }),
      column.accessor('plan_name', {
        header: t.plan,
        enableSorting: false,
        meta: { class: 'wrap' },
      }),
      column.accessor('starts_on', { header: t.firstDay, meta: month, cell: day }),
      column.accessor('ends_on', { header: t.lastDay, meta: month, cell: day }),
      column.accessor('status', {
        header: t.status,
        meta: { text: (value) => t.statuses[value as MemberSubscription['status']] },
        enableSorting: false,
        cell: (info) => t.statuses[info.getValue()],
      }),
      mixedAmountColumn<MemberSubscription>('price', t.price, ({ price, currency }) => ({
        amount: price,
        currency,
      })),
      mixedAmountColumn<MemberSubscription>('due', t.owes, (item) => ({
        amount: amountDue(item),
        currency: item.currency,
      })),
      column.display({
        id: 'actions',
        header: t.actions,
        meta: { class: 'row-actions' },
        cell: ({ row: { original } }) =>
          flexRenderComponent(EditSubscriptionLinkComponent, {
            inputs: { id: original.id, name: `${original.plan_name}, ${original.member_name}` },
          }),
      }),
    ]);
  });
}
