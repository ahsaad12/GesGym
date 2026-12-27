import { Component, computed, effect, inject, input } from '@angular/core';
import { Router } from '@angular/router';
import { flexRenderComponent } from '@tanstack/angular-table';

import { BrandStore } from '@core/brand/brand.store';
import { I18nService } from '@core/i18n/i18n.service';
import { mixedAmountColumn } from '@shared/data-table/amount-column';
import {
  DataTableColumn,
  createDataTableColumnHelper,
} from '@shared/data-table/data-table-features';
import { DataTableComponent } from '@shared/data-table/data-table.component';
import { EmptyStateComponent } from '@shared/kilo/empty-state.component';
import { MemberLinkComponent, PhoneNumberComponent } from '@shared/members/member-cells.component';
import { DateRangeComponent } from '@shared/members/subscription-cells.component';
import { paymentColumns } from '@shared/payments/payment-columns';
import { PAYMENT_METHODS, Payment } from '@shared/payments/payment.types';
import { addDays, today } from '@shared/utils/dates';
import { MoneyPipe } from '@shared/utils/money';
import { DailyReportStore } from '../daily-report.store';
import { DailyReport, NewSubscription } from '../reports.types';

type NewMember = DailyReport['new_members'][number];

const paymentColumn = createDataTableColumnHelper<Payment>();
const subscriptionColumn = createDataTableColumnHelper<NewSubscription>();
const memberColumn = createDataTableColumnHelper<NewMember>();

/** Everything that happened on one day, ready to print. */
@Component({
  selector: 'app-daily-report',
  imports: [DataTableComponent, EmptyStateComponent, MoneyPipe],
  providers: [DailyReportStore],
  templateUrl: './daily-report.component.html',
})
export class DailyReportComponent {
  readonly i18n = inject(I18nService);
  readonly store = inject(DailyReportStore);
  readonly gymName = inject(BrandStore).name;
  private readonly router = inject(Router);

  /** From the address, so a report can be bookmarked. Today when missing. */
  readonly date = input<string>();
  readonly day = computed(() => this.date() || today());
  readonly isToday = computed(() => this.day() >= today());
  readonly methods = PAYMENT_METHODS;
  readonly rowId = ({ id }: { id: number }) => String(id);
  readonly paymentColumns = computed<DataTableColumn<Payment>[]>(() => {
    const { plan, method, recordedBy, amount } = paymentColumns(this.i18n);
    return [
      paymentColumn.accessor('member_name', {
        header: this.i18n.texts().titles.member,
        meta: { class: 'wrap' },
        cell: ({ row: { original } }) => memberLink(original.member_id, original.member_name),
      }),
      plan,
      method,
      recordedBy,
      amount,
    ];
  });
  readonly subscriptionColumns = computed<DataTableColumn<NewSubscription>[]>(() => {
    const t = this.i18n.texts();
    return [
      subscriptionColumn.accessor('member_name', {
        header: t.titles.member,
        meta: { class: 'wrap' },
        cell: ({ row: { original } }) => memberLink(original.member_id, original.member_name),
      }),
      subscriptionColumn.accessor('plan_name', { header: t.plan, meta: { class: 'wrap' } }),
      subscriptionColumn.accessor('starts_on', {
        header: t.dates,
        enableGlobalFilter: false,
        cell: ({ row: { original } }) =>
          flexRenderComponent(DateRangeComponent, {
            inputs: { from: original.starts_on, to: original.ends_on },
          }),
      }),
      mixedAmountColumn<NewSubscription>('price', t.price, ({ price, currency }) => ({
        amount: price,
        currency,
      })),
    ];
  });
  readonly memberColumns = computed(() => {
    const t = this.i18n.texts();
    return memberColumn.columns([
      memberColumn.accessor('name', {
        header: t.name,
        meta: { class: 'wrap' },
        cell: ({ row: { original } }) => memberLink(original.id, original.name),
      }),
      memberColumn.accessor('phone', {
        header: t.phone,
        cell: (info) =>
          flexRenderComponent(PhoneNumberComponent, { inputs: { phone: info.getValue() } }),
      }),
    ]);
  });

  constructor() {
    effect(() => this.store.open(this.day()));
  }

  open(date: string): void {
    if (date) this.router.navigate([], { queryParams: { date } });
  }

  move(days: number): void {
    this.open(addDays(this.day(), days));
  }

  print(): void {
    window.print();
  }
}

function memberLink(id: number, name: string) {
  return flexRenderComponent(MemberLinkComponent, { inputs: { id, name } });
}
