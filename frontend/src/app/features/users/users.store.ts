import { Injectable, computed, inject } from '@angular/core';

import { I18nService } from '@core/i18n/i18n.service';
import { loader } from '@shared/api/loader';
import { ServerGroups } from '@shared/data-table/server-groups';
import { TableState } from '@shared/data-table/table-state';
import { UsersApi } from './users.api';

/** One page of the people who can sign in. */
@Injectable()
export class UsersStore {
  private readonly api = inject(UsersApi);
  private readonly i18n = inject(I18nService);

  readonly table = new TableState();
  readonly groups = new ServerGroups(this.table, this.api);
  private readonly page = loader(this.table.params, (params) => this.api.list(params), {
    refreshOnReturn: true,
  });

  readonly users = computed(() => this.page.data()?.data);
  readonly total = computed(() => this.page.data()?.meta.total ?? 0);
  readonly error = this.page.error;
  readonly isLoading = this.page.isLoading;
  readonly exportUrl = computed(() =>
    this.api.exportUrl({ ...this.table.criteria(), lang: this.i18n.language() }),
  );
}
