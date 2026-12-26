import { Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { flexRenderComponent } from '@tanstack/angular-table';

import { today } from '../core/dates';
import { I18nService } from '../core/i18n/i18n.service';
import { MemberSummary } from '../core/models/member';
import { MemberService } from '../core/services/member.service';
import { createDataTableColumnHelper } from '../shared/data-table/data-table-features';
import { DataTableComponent } from '../shared/data-table/data-table.component';
import { EmptyStateComponent } from '../shared/empty-state.component';
import {
  EditMemberLinkComponent,
  MemberLinkComponent,
  PhoneNumberComponent,
} from './member-cells.component';

type Membership = 'active' | 'upcoming' | 'expired' | 'none';

const column = createDataTableColumnHelper<MemberSummary>();

@Component({
  selector: 'app-member-list',
  imports: [DataTableComponent, EmptyStateComponent, RouterLink],
  templateUrl: './member-list.component.html',
})
export class MemberListComponent {
  readonly i18n = inject(I18nService);

  readonly members = signal<MemberSummary[] | undefined>(undefined);
  readonly error = signal<unknown>(null);

  readonly memberId = (member: MemberSummary) => String(member.id);
  readonly columns = computed(() => {
    const t = this.i18n.texts();
    return column.columns([
      column.accessor('name', {
        header: t.name,
        cell: ({ row: { original } }) =>
          flexRenderComponent(MemberLinkComponent, {
            inputs: { id: original.id, name: original.name },
          }),
        meta: { class: 'wrap' },
        enableGrouping: false,
      }),
      column.accessor('phone', {
        header: t.phone,
        cell: (info) =>
          flexRenderComponent(PhoneNumberComponent, { inputs: { phone: info.getValue() } }),
        enableGrouping: false,
      }),
      column.accessor((member) => member.email ?? undefined, {
        id: 'email',
        header: t.email,
        meta: { class: 'wrap' },
        enableGrouping: false,
        sortFn: 'text',
        sortUndefined: 'last',
      }),
      column.accessor(membershipOf, {
        id: 'membership',
        header: t.membership,
        cell: (info) => t.memberships[info.getValue()],
        meta: { text: (membership) => t.memberships[membership as Membership] },
      }),
      column.accessor((member) => member.ends_on ?? undefined, {
        id: 'ends_on',
        header: t.lastDay,
        meta: { class: 'wrap' },
        cell: (info) => {
          const day = info.getValue();
          return day ? this.i18n.day(day) : '';
        },
        enableGrouping: false,
        enableGlobalFilter: false,
        sortFn: 'basic',
        sortUndefined: 'last',
      }),
      column.display({
        id: 'actions',
        header: t.actions,
        meta: { class: 'row-actions' },
        cell: ({ row: { original } }) =>
          flexRenderComponent(EditMemberLinkComponent, {
            inputs: { id: original.id, name: original.name },
          }),
      }),
    ]);
  });

  constructor() {
    inject(MemberService)
      .list()
      .pipe(takeUntilDestroyed())
      .subscribe({
        next: ({ items }) => this.members.set(items),
        error: (error: unknown) => this.error.set(error),
      });
  }
}

function membershipOf(member: MemberSummary): Membership {
  if (!member.ends_on) return 'none';
  if (member.is_active) return 'active';
  return member.ends_on >= today() ? 'upcoming' : 'expired';
}
