import { Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { flexRenderComponent } from '@tanstack/angular-table';

import { ROLES, Role } from '@core/auth/auth.types';
import { I18nService } from '@core/i18n/i18n.service';
import { createDataTableColumnHelper } from '@shared/data-table/data-table-features';
import { DataTableComponent, ServerControl } from '@shared/data-table/data-table.component';
import { UsersStore } from '../users.store';
import { User } from '../users.types';

/** The edit button of a user in the table. */
@Component({
  selector: 'app-edit-user-link',
  imports: [RouterLink],
  template: `<a
    class="button secondary"
    [routerLink]="['/users', id(), 'edit']"
    [attr.aria-label]="i18n.texts().edit + ' ' + name()"
    >{{ i18n.texts().edit }}</a
  >`,
})
export class EditUserLinkComponent {
  readonly i18n = inject(I18nService);
  readonly id = input.required<number>();
  readonly name = input.required<string>();
}

const column = createDataTableColumnHelper<User>();

/** Everyone who can sign in. */
@Component({
  selector: 'app-user-list',
  imports: [DataTableComponent, RouterLink],
  providers: [UsersStore],
  templateUrl: './user-list.component.html',
})
export class UserListComponent {
  readonly i18n = inject(I18nService);
  readonly store = inject(UsersStore);

  readonly userId = (user: User) => String(user.id);
  readonly server = computed<ServerControl>(() => {
    const t = this.i18n.texts();
    return {
      state: this.store.table,
      rowCount: this.store.total(),
      groups: this.store.groups,
      exportUrl: this.store.exportUrl(),
      filters: [
        {
          id: 'role',
          label: t.role,
          options: ROLES.map((value) => ({ value, text: t.roles[value] })),
        },
      ],
    };
  });
  readonly columns = computed(() => {
    const t = this.i18n.texts();
    return column.columns([
      column.accessor('name', { header: t.name, meta: { class: 'wrap' } }),
      column.accessor('email', { header: t.email, meta: { class: 'wrap' } }),
      column.accessor('role', {
        header: t.role,
        meta: { text: (value) => t.roles[value as Role] },
        cell: (info) => t.roles[info.getValue()],
      }),
      column.accessor(
        (user) => {
          if (!user.is_active) return t.access.blocked;
          return user.must_change_password ? t.access.firstPassword : t.access.allowed;
        },
        {
          id: 'access',
          header: t.access.title,
          enableSorting: false,
          meta: {
            class: 'wrap',
            groupText: (value) => t.access[value as 'allowed' | 'blocked' | 'firstPassword'],
          },
        },
      ),
      column.display({
        id: 'actions',
        header: t.actions,
        meta: { class: 'row-actions' },
        cell: ({ row: { original } }) =>
          flexRenderComponent(EditUserLinkComponent, {
            inputs: { id: original.id, name: original.name },
          }),
      }),
    ]);
  });
}
