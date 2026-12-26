import { Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { flexRenderComponent } from '@tanstack/angular-table';

import { AuthStore } from '@core/auth/auth.store';
import { I18nService } from '@core/i18n/i18n.service';
import { createDataTableColumnHelper } from '@shared/data-table/data-table-features';
import { DataTableComponent, ServerControl } from '@shared/data-table/data-table.component';
import { EmptyStateComponent } from '@shared/kilo/empty-state.component';
import { PhoneLinkComponent } from '@shared/members/member-cells.component';
import { PackagesStore } from '../packages.store';
import { Package, STATES } from '../private-classes.types';

/** A member's name in the table, leading to their classes. */
@Component({
  selector: 'app-package-link',
  imports: [RouterLink],
  template: `<a [routerLink]="['/private-classes', id()]" dir="auto">{{ name() }}</a>`,
})
export class PackageLinkComponent {
  readonly id = input.required<number>();
  readonly name = input.required<string>();
}

const column = createDataTableColumnHelper<Package>();

/** The private clients of a coach, or of all coaches for an admin. */
@Component({
  selector: 'app-package-list',
  imports: [DataTableComponent, EmptyStateComponent],
  providers: [PackagesStore],
  templateUrl: './package-list.component.html',
})
export class PackageListComponent {
  readonly i18n = inject(I18nService);
  readonly store = inject(PackagesStore);
  readonly isAdmin = inject(AuthStore).isAdmin;

  readonly packageId = (item: Package) => String(item.id);
  readonly server = computed<ServerControl>(() => {
    const t = this.i18n.texts();
    const coaches = this.store.coaches();
    return {
      state: this.store.table,
      rowCount: this.store.total(),
      groups: this.store.groups,
      exportUrl: this.isAdmin() ? this.store.exportUrl() : undefined,
      filters: [
        {
          id: 'state',
          label: t.status,
          options: STATES.map((value) => ({ value, text: t.packageStates[value] })),
        },
        ...(coaches
          ? [
              {
                id: 'coach_id',
                label: t.roles.coach,
                options: coaches.map(({ id, name }) => ({ value: String(id), text: name })),
              },
            ]
          : []),
      ],
    };
  });
  readonly columns = computed(() => {
    const t = this.i18n.texts();
    return column.columns([
      column.accessor('member_name', {
        header: t.titles.member,
        meta: { class: 'wrap' },
        cell: ({ row: { original } }) =>
          flexRenderComponent(PackageLinkComponent, {
            inputs: { id: original.id, name: original.member_name },
          }),
      }),
      column.accessor('member_phone', {
        header: t.phone,
        enableSorting: false,
        cell: (info) =>
          flexRenderComponent(PhoneLinkComponent, { inputs: { phone: info.getValue() } }),
      }),
      ...(this.isAdmin()
        ? [
            column.accessor('coach', {
              header: t.roles.coach,
              enableSorting: false,
              meta: { class: 'wrap' },
            }),
          ]
        : []),
      column.accessor('plan_name', {
        header: t.plan,
        enableSorting: false,
        meta: { class: 'wrap' },
      }),
      column.accessor(
        ({ class_count, classes_done }) => t.leftOf(class_count - classes_done, class_count),
        { id: 'left', header: t.classesLeftHeader, enableSorting: false },
      ),
      column.accessor('ends_on', {
        header: t.lastDay,
        meta: { groupText: (month) => this.i18n.month(month) },
        cell: (info) => this.i18n.day(info.getValue()),
      }),
    ]);
  });
}
