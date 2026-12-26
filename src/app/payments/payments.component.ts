import { Component, computed, inject, signal } from '@angular/core';
import { flexRenderComponent } from '@tanstack/angular-table';
import { Subscription } from 'rxjs';

import { I18nService } from '../core/i18n/i18n.service';
import { today } from '../core/dates';
import { Payment, PaymentList, PaymentMethod } from '../core/models/payment';
import { Currency } from '../core/money';
import { PaymentService } from '../core/services/payment.service';
import { MemberLinkComponent } from '../members/member-cells.component';
import { ReceiptLinkComponent } from '../receipts/receipt-link.component';
import { ReceiptPromptComponent } from '../receipts/receipt-prompt.component';
import { amountColumn } from '../shared/data-table/amount-column';
import { createDataTableColumnHelper } from '../shared/data-table/data-table-features';
import { DataTableComponent } from '../shared/data-table/data-table.component';
import { EmptyStateComponent } from '../shared/empty-state.component';
import { AddPaymentComponent } from './add-payment.component';

const column = createDataTableColumnHelper<Payment>();

/** Payments of a period, by default this month so far. */
@Component({
  selector: 'app-payments',
  imports: [
    AddPaymentComponent,
    DataTableComponent,
    EmptyStateComponent,
    ReceiptPromptComponent,
  ],
  templateUrl: './payments.component.html',
})
export class PaymentsComponent {
  readonly i18n = inject(I18nService);
  private readonly service = inject(PaymentService);
  private request?: Subscription;

  readonly from = signal(today().slice(0, 8) + '01');
  readonly to = signal(today());
  readonly result = signal<PaymentList | null>(null);
  readonly error = signal<unknown>(null);
  readonly adding = signal(false);
  /** The payment whose receipt is being offered. */
  readonly justPaid = signal<Payment | null>(null);

  readonly paymentId = (payment: Payment) => String(payment.id);
  readonly columns = computed(() => {
    const t = this.i18n.texts();
    return column.columns([
      column.accessor('paid_on', {
        header: t.date,
        cell: (info) => this.i18n.day(info.getValue()),
        footer: t.total,
        enableGrouping: false,
        enableGlobalFilter: false,
      }),
      column.accessor('member_name', {
        header: t.titles.member,
        cell: ({ row: { original } }) =>
          flexRenderComponent(MemberLinkComponent, {
            inputs: { id: original.member_id, name: original.member_name },
          }),
        enableGrouping: false,
      }),
      column.accessor('plan_name', { header: t.plan }),
      column.accessor('method', {
        header: t.method,
        cell: (info) => t.methods[info.getValue()],
        meta: { text: (method) => t.methods[method as PaymentMethod] },
      }),
      column.accessor((payment) => payment.recorded_by ?? undefined, {
        id: 'recorded_by',
        header: t.recordedBy,
        sortFn: 'text',
      }),
      this.amountColumn('USD'),
      this.amountColumn('LBP'),
      column.display({
        id: 'actions',
        header: t.actions,
        meta: { class: 'row-actions' },
        cell: ({ row }) =>
          flexRenderComponent(ReceiptLinkComponent, {
            inputs: { payment: row.original, label: t.receipt.short },
          }),
      }),
    ]);
  });

  constructor() {
    this.load();
  }

  paymentAdded(payment: Payment): void {
    this.adding.set(false);
    this.justPaid.set(payment);
    this.load();
  }

  load(): void {
    // A slow answer for an earlier period must not replace a newer one.
    this.request?.unsubscribe();
    this.result.set(null);
    this.error.set(null);
    this.request = this.service.list(this.from(), this.to()).subscribe({
      next: (result) => this.result.set(result),
      error: (error: unknown) => this.error.set(error),
    });
  }

  private amountColumn(currency: Currency) {
    return amountColumn<Payment>(currency, this.i18n.texts().amount, (payment) =>
      payment.paid_currency === currency ? payment.paid_amount : undefined,
    );
  }
}
