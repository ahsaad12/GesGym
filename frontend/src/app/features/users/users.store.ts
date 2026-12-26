import { Injectable, computed, inject } from '@angular/core';

import { loader } from '@shared/api/loader';
import { TableState } from '@shared/data-table/table-state';
import { UsersApi } from './users.api';

/** One page of the people who can sign in. */
@Injectable()
export class UsersStore {
  private readonly api = inject(UsersApi);

  readonly table = new TableState();
  private readonly page = loader(this.table.params, (params) => this.api.list(params));

  readonly users = computed(() => this.page.data()?.data);
  readonly total = computed(() => this.page.data()?.meta.total ?? 0);
  readonly error = this.page.error;
  readonly isLoading = this.page.isLoading;
}
