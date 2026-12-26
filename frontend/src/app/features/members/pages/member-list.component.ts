import { Component, computed, inject, input } from '@angular/core';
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

/** One plan per line, so English and Arabic names do not mix. */
@Component({
  selector: 'app-plan-names',
  template: `
    @for (name of names(); track name) {
      <div><bdi>{{ name }}</bdi></div>
    }
  `,
})
export class PlanNamesComponent {
  readonly names = input.required<string[]>();
}

/** Edits a member or their subscription. */
@Component({
  selector: 'app-member-actions',
  imports: [EditMemberLinkComponent, RouterLink],
  template: `
    <app-edit-member-link [id]="member().id" [name]="member().name" />
    @if (member().subscription_ids.length) {
      <a
        class="button secondary"
        [routerLink]="link()"
        [queryParams]="isOne() ? { from: 'members' } : {}"
        [attr.aria-label]="i18n.texts().titles.editSubscription + ' ' + member().name"
        >{{ i18n.texts().titles.editSubscription }}</a
      >
    }
  `,
})
export class MemberActionsComponent {
  readonly i18n = inject(I18nService);
  readonly member = input.required<MemberSummary>();
  readonly isOne = computed(() => this.member().subscription_ids.length === 1);
  /** With several, the page of the member lets the admin choose. */
  readonly link = computed(() => {
    const { id, subscription_ids } = this.member();
    return this.isOne() ? ['/subscriptions', subscription_ids[0], 'edit'] : ['/members', id];
  });
}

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
      groups: this.store.groups,
      filters: [
        {
          id: 'membership',
          label: t.membership,
          options: MEMBERSHIPS.map((value) => ({ value, text: t.memberships[value] })),
        },
        {
          id: 'plan_id',
          label: t.plan,
          options: this.store.plans().map(({ id, name }) => ({ value: String(id), text: name })),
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
        meta: { text: (value) => t.memberships[value as MemberSummary['membership']] },
        cell: (info) => t.memberships[info.getValue()],
        // The filter above the table separates these.
        enableSorting: false,
      }),
      column.accessor('plans', {
        header: t.plan,
        meta: { class: 'wrap' },
        enableSorting: false,
        cell: (info) =>
          flexRenderComponent(PlanNamesComponent, { inputs: { names: info.getValue() } }),
      }),
      column.accessor('ends_on', {
        header: t.lastDay,
        meta: { class: 'wrap', groupText: (month) => this.i18n.month(month) },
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
              meta: { class: 'row-actions several' },
              cell: ({ row: { original } }) =>
                flexRenderComponent(MemberActionsComponent, { inputs: { member: original } }),
            }),
          ]
        : []),
    ]);
  });
}
