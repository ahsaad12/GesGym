import { Component, ElementRef, computed, effect, inject, signal, viewChild } from '@angular/core';
import { flexRenderComponent } from '@tanstack/angular-table';

import { BrandStore } from '@core/brand/brand.store';
import { I18nService } from '@core/i18n/i18n.service';
import { BalancePipe } from '@shared/utils/money';
import { MemberLinkComponent, PhoneLinkComponent } from '@shared/members/member-cells.component';
import { amountColumn } from '@shared/data-table/amount-column';
import { createDataTableColumnHelper } from '@shared/data-table/data-table-features';
import { DataTableComponent } from '@shared/data-table/data-table.component';
import { EmptyStateComponent } from '@shared/kilo/empty-state.component';
import { AddPaymentComponent } from '@shared/payments/add-payment.component';
import { Payment } from '@shared/payments/payment.types';
import { ReceiptPromptComponent } from '@shared/payments/receipt-prompt.component';
import { LogoHintComponent } from '@shared/whatsapp/logo-hint.component';
import { FollowUpStore } from '../follow-up.store';
import { EndingMembership, UnpaidMember } from '../follow-up.types';
import { EndingActionsComponent } from './ending-actions.component';
import { UnpaidActionsComponent } from './unpaid-actions.component';

const endingColumn = createDataTableColumnHelper<EndingMembership>();
const unpaidColumn = createDataTableColumnHelper<UnpaidMember>();
const balance = new BalancePipe();

/** Members to contact: memberships to renew and debts to collect. */
@Component({
  selector: 'app-follow-up',
  imports: [
    AddPaymentComponent,
    DataTableComponent,
    EmptyStateComponent,
    LogoHintComponent,
    ReceiptPromptComponent,
  ],
  providers: [FollowUpStore],
  templateUrl: './follow-up.component.html',
  styles: `
    .panel,
    app-receipt-prompt {
      display: block;
      margin-top: 1.5rem;
    }
  `,
})
export class FollowUpComponent {
  readonly i18n = inject(I18nService);
  readonly store = inject(FollowUpStore);
  private readonly gymName = inject(BrandStore).name;

  /** Whose payment is being recorded. */
  readonly paying = signal<UnpaidMember | null>(null);
  /** The payment whose receipt is being offered. */
  readonly justPaid = signal<Payment | null>(null);
  private readonly panel = viewChild<ElementRef<HTMLElement>>('panel');

  readonly dayChoices = [7, 14, 30];
  readonly endingLists = computed(() => {
    const result = this.store.result();
    const t = this.i18n.texts();
    if (!result) return [];
    return [
      {
        id: 'expiring',
        title: t.endingSoon,
        empty: t.noneEnding,
        fileName: 'ending-soon',
        columns: this.endingColumns(t.reminders.ending),
        members: result.expiring,
      },
      {
        id: 'expired',
        title: t.endedRecently,
        empty: t.noneEnded,
        fileName: 'ended-recently',
        columns: this.endingColumns(t.reminders.ended),
        members: result.expired,
      },
    ];
  });
  readonly hasEnding = computed(() => this.endingLists().some(({ members }) => members.length));
  readonly hasReminders = computed(() => this.hasEnding() || !!this.store.result()?.unpaid.length);
  readonly unpaidColumns = computed(() => {
    const t = this.i18n.texts();
    return unpaidColumn.columns([
      unpaidColumn.accessor('name', {
        header: t.name,
        cell: ({ row }) => memberLink(row.original),
        meta: { class: 'wrap' },
        footer: t.total,
      }),
      unpaidColumn.accessor('phone', {
        header: t.phone,
        cell: (info) => phoneLink(info.getValue()),
      }),
      unpaidColumn.accessor('since', {
        header: t.unpaidSince,
        meta: { class: 'wrap', groupText: (month) => this.i18n.month(month) },
        getGroupingValue: ({ since }) => since.slice(0, 7),
        cell: (info) => this.i18n.day(info.getValue()),
        enableGlobalFilter: false,
      }),
      // Not searched, so the digits of a phone number do not find amounts.
      {
        ...amountColumn<UnpaidMember>('USD', t.owes, (member) => member.balance.USD),
        enableGlobalFilter: false,
      },
      {
        ...amountColumn<UnpaidMember>('LBP', t.owes, (member) => member.balance.LBP),
        enableGlobalFilter: false,
      },
      unpaidColumn.display({
        id: 'actions',
        header: t.actions,
        meta: { class: 'row-actions several' },
        cell: ({ row: { original } }) =>
          flexRenderComponent(UnpaidActionsComponent, {
            inputs: {
              member: original,
              reminder: t.reminders.unpaid(
                original.name,
                balance.transform(original.balance),
                this.gymName(),
              ),
            },
            outputs: { pay: () => this.pay(original) },
          }),
      }),
    ]);
  });
  readonly memberId = (member: { id: number }) => String(member.id);

  constructor() {
    // The form is above the list and may be out of view.
    effect(() => {
      const panel = this.paying() && this.panel()?.nativeElement;
      panel?.scrollIntoView({ block: 'center' });
      panel?.focus({ preventScroll: true });
    });
  }

  pay(member: UnpaidMember): void {
    this.justPaid.set(null);
    this.paying.set(member);
  }

  paid(payment: Payment): void {
    this.paying.set(null);
    this.justPaid.set(payment);
    this.store.reload();
  }

  private endingColumns(reminder: (name: string, day: string, gym: string) => string) {
    const t = this.i18n.texts();
    return endingColumn.columns([
      endingColumn.accessor('name', {
        header: t.name,
        cell: ({ row }) => memberLink(row.original),
        meta: { class: 'wrap' },
      }),
      endingColumn.accessor('phone', {
        header: t.phone,
        cell: (info) => phoneLink(info.getValue()),
      }),
      endingColumn.accessor('ends_on', {
        header: t.lastDay,
        meta: { groupText: (day) => this.i18n.day(day) },
        cell: ({ row: { original } }) =>
          `${this.i18n.day(original.ends_on)} (${this.i18n.relativeDay(original.days_left)})`,
        enableGlobalFilter: false,
      }),
      endingColumn.display({
        id: 'actions',
        header: t.actions,
        meta: { class: 'row-actions several' },
        cell: ({ row: { original } }) =>
          flexRenderComponent(EndingActionsComponent, {
            inputs: {
              member: original,
              reminder: reminder(original.name, this.i18n.day(original.ends_on), this.gymName()),
            },
          }),
      }),
    ]);
  }
}

function memberLink({ id, name }: { id: number; name: string }) {
  return flexRenderComponent(MemberLinkComponent, { inputs: { id, name } });
}

function phoneLink(phone: string) {
  return flexRenderComponent(PhoneLinkComponent, { inputs: { phone } });
}
