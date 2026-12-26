import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { flexRenderComponent } from '@tanstack/angular-table';

import { AuthStore } from '@core/auth/auth.store';
import { I18nService } from '@core/i18n/i18n.service';
import { createDataTableColumnHelper } from '@shared/data-table/data-table-features';
import { DataTableComponent, ServerControl } from '@shared/data-table/data-table.component';
import { EmptyStateComponent } from '@shared/kilo/empty-state.component';
import {
  EditMemberLinkComponent,
  MemberLinkComponent,
  PhoneNumberComponent,
} from '@shared/members/member-cells.component';
import { MembersStore } from '../members.store';
import { MEMBERSHIPS, MemberSummary } from '../members.types';

const column = createDataTableColumnHelper<MemberSummary>();

@Component({
  selector: 'app-member-list',
  imports: [DataTableComponent, EmptyStateComponent, RouterLink],
  providers: [MembersStore],
  templateUrl: './member-list.component.html',
})
export class MemberListComponent {
  readonly i18n = inject(I18nService);
  readonly store = inject(MembersStore);
  /** Coaches only look. */
  readonly isAdmin = inject(AuthStore).isAdmin;

  readonly memberId = (member: MemberSummary) => String(member.id);
  readonly server = computed<ServerControl>(() => {
    const t = this.i18n.texts();
    return {
      state: this.store.table,
      rowCount: this.store.total(),
      filters: [
        {
          id: 'membership',
          label: t.membership,
          options: MEMBERSHIPS.map((value) => ({ value, text: t.memberships[value] })),
        },
      ],
      exportUrl: this.isAdmin() ? this.store.exportUrl() : undefined,
    };
  });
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
      }),
      column.accessor('phone', {
        header: t.phone,
        cell: (info) =>
          flexRenderComponent(PhoneNumberComponent, { inputs: { phone: info.getValue() } }),
      }),
      column.accessor('email', { header: t.email, meta: { class: 'wrap' } }),
      column.accessor('membership', {
        header: t.membership,
        cell: (info) => t.memberships[info.getValue()],
        // The filter above the table separates these.
        enableSorting: false,
      }),
      column.accessor('ends_on', {
        header: t.lastDay,
        meta: { class: 'wrap' },
        cell: (info) => {
          const day = info.getValue();
          return day ? this.i18n.day(day) : '';
        },
      }),
      ...(this.isAdmin()
        ? [
            column.display({
              id: 'actions',
              header: t.actions,
              meta: { class: 'row-actions' },
              cell: ({ row: { original } }) =>
                flexRenderComponent(EditMemberLinkComponent, {
                  inputs: { id: original.id, name: original.name },
                }),
            }),
          ]
        : []),
    ]);
  });
}
