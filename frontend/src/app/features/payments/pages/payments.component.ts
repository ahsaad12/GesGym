import { Component, computed, inject, signal } from '@angular/core';
import { flexRenderComponent } from '@tanstack/angular-table';

import { I18nService } from '@core/i18n/i18n.service';
import { amountColumn } from '@shared/data-table/amount-column';
import { createDataTableColumnHelper } from '@shared/data-table/data-table-features';
import { DataTableComponent, ServerControl } from '@shared/data-table/data-table.component';
import { EmptyStateComponent } from '@shared/kilo/empty-state.component';
import { MemberLinkComponent } from '@shared/members/member-cells.component';
import { AddPaymentComponent } from '@shared/payments/add-payment.component';
import { PAYMENT_METHODS, Payment, PaymentMethod } from '@shared/payments/payment.types';
import { ReceiptLinkComponent } from '@shared/payments/receipt-link.component';
import { ReceiptPromptComponent } from '@shared/payments/receipt-prompt.component';
import { LogoHintComponent } from '@shared/whatsapp/logo-hint.component';
import { Currency } from '@shared/utils/money';
import { PaymentsStore } from '../payments.store';

const column = createDataTableColumnHelper<Payment>();
const toOption = ({ id, name }: { id: number; name: string }) => ({ value: String(id), text: name });

/** Payments of a period, by default this month so far. */
@Component({
  selector: 'app-payments',
  imports: [AddPaymentComponent, DataTableComponent, EmptyStateComponent, LogoHintComponent, ReceiptPromptComponent],
  providers: [PaymentsStore],
  templateUrl: './payments.component.html',
})
export class PaymentsComponent {
  readonly i18n = inject(I18nService);
  readonly store = inject(PaymentsStore);

  readonly adding = signal(false);
  /** The payment whose receipt is being offered. */
  readonly justPaid = signal<Payment | null>(null);

  readonly paymentId = (payment: Payment) => String(payment.id);
  readonly server = computed<ServerControl>(() => {
    const t = this.i18n.texts();
    const { plans, recorders } = this.store.choices();
    return {
      state: this.store.table,
      rowCount: this.store.total(),
      groups: this.store.groups,
      filters: [
        { id: 'plan_id', label: t.plan, options: plans.map(toOption) },
        {
          id: 'method',
          label: t.method,
          options: PAYMENT_METHODS.map((value) => ({ value, text: t.methods[value] })),
        },
        { id: 'recorded_by', label: t.recordedBy, options: recorders.map(toOption) },
      ],
      exportUrl: this.store.exportUrl(),
    };
  });
  readonly columns = computed(() => {
    const t = this.i18n.texts();
    return column.columns([
      column.accessor('paid_on', {
        header: t.date,
        meta: { class: 'wrap', groupText: (month) => this.i18n.month(month) },
        cell: (info) => this.i18n.day(info.getValue()),
        footer: t.total,
      }),
      column.accessor('member_name', {
        header: t.titles.member,
        meta: { class: 'wrap' },
        cell: ({ row: { original } }) =>
          flexRenderComponent(MemberLinkComponent, {
            inputs: { id: original.member_id, name: original.member_name },
          }),
      }),
      column.accessor('plan_name', { header: t.plan, meta: { class: 'wrap' } }),
      column.accessor('method', {
        header: t.method,
        meta: { text: (value) => t.methods[value as PaymentMethod] },
        cell: (info) => t.methods[info.getValue()],
      }),
      column.accessor('recorded_by', { header: t.recordedBy, meta: { class: 'wrap' } }),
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

  paymentAdded(payment: Payment): void {
    this.adding.set(false);
    this.justPaid.set(payment);
    this.store.reload();
  }

  private amountColumn(currency: Currency) {
    return amountColumn<Payment>(
      currency,
      this.i18n.texts().amount,
      (payment) => (payment.paid_currency === currency ? payment.paid_amount : undefined),
      this.store.totals()[currency],
    );
  }
}
