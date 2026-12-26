import { Component, computed, inject, signal } from '@angular/core';
import { flexRenderComponent } from '@tanstack/angular-table';
import { Subscription } from 'rxjs';

import { I18nService } from '../core/i18n/i18n.service';
import { EndingMembership, FollowUp, UnpaidMember } from '../core/models/follow-up';
import { BalancePipe } from '../core/money';
import { FollowUpService } from '../core/services/follow-up.service';
import { MemberLinkComponent, PhoneLinkComponent } from '../members/member-cells.component';
import { amountColumn } from '../shared/data-table/amount-column';
import { createDataTableColumnHelper } from '../shared/data-table/data-table-features';
import { DataTableComponent } from '../shared/data-table/data-table.component';
import { EmptyStateComponent } from '../shared/empty-state.component';
import { ReminderLinkComponent } from './reminder-link.component';

const endingColumn = createDataTableColumnHelper<EndingMembership>();
const unpaidColumn = createDataTableColumnHelper<UnpaidMember>();
const balance = new BalancePipe();

/** Members to contact: memberships to renew and debts to collect. */
@Component({
  selector: 'app-follow-up',
  imports: [DataTableComponent, EmptyStateComponent],
  templateUrl: './follow-up.component.html',
})
export class FollowUpComponent {
  readonly i18n = inject(I18nService);
  private readonly service = inject(FollowUpService);
  private request?: Subscription;

  readonly dayChoices = [7, 14, 30];
  readonly days = signal(7);
  readonly result = signal<FollowUp | null>(null);
  readonly error = signal<unknown>(null);
  readonly endingLists = computed(() => {
    const result = this.result();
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
        meta: { class: 'wrap' },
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
        meta: { class: 'row-actions' },
        cell: ({ row: { original } }) =>
          reminderLink(
            original,
            t.reminders.unpaid(original.name, balance.transform(original.balance)),
          ),
      }),
    ]);
  });
  readonly memberId = (member: { id: number }) => String(member.id);

  constructor() {
    this.load();
  }

  setDays(days: number): void {
    this.days.set(days);
    this.load();
  }

  private endingColumns(reminder: (name: string, day: string) => string) {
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
        cell: ({ row: { original } }) =>
          `${this.i18n.day(original.ends_on)} (${this.i18n.relativeDay(original.days_left)})`,
        enableGlobalFilter: false,
      }),
      endingColumn.display({
        id: 'actions',
        header: t.actions,
        meta: { class: 'row-actions' },
        cell: ({ row: { original } }) =>
          reminderLink(original, reminder(original.name, this.i18n.day(original.ends_on))),
      }),
    ]);
  }

  private load(): void {
    // A slow answer for an earlier choice must not replace a newer one.
    this.request?.unsubscribe();
    this.error.set(null);
    this.request = this.service.get(this.days()).subscribe({
      next: (result) => this.result.set(result),
      error: (error: unknown) => {
        this.result.set(null);
        this.error.set(error);
      },
    });
  }
}

function memberLink({ id, name }: { id: number; name: string }) {
  return flexRenderComponent(MemberLinkComponent, { inputs: { id, name } });
}

function phoneLink(phone: string) {
  return flexRenderComponent(PhoneLinkComponent, { inputs: { phone } });
}

function reminderLink({ id, phone }: { id: number; phone: string }, text: string) {
  return flexRenderComponent(ReminderLinkComponent, { inputs: { id, phone, text } });
}
