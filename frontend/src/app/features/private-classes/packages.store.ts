import { Injectable, computed, inject } from '@angular/core';

import { loader } from '@shared/api/loader';
import { TableState } from '@shared/data-table/table-state';
import { PrivateClassesApi } from './private-classes.api';

/** One page of the packages of private classes. */
@Injectable()
export class PackagesStore {
  private readonly api = inject(PrivateClassesApi);

  readonly table = new TableState();
  private readonly page = loader(this.table.params, (params) => this.api.list(params));

  readonly packages = computed(() => this.page.data()?.data);
  readonly total = computed(() => this.page.data()?.meta.total ?? 0);
  readonly coaches = computed(() => this.page.data()?.filters?.coaches);
  readonly error = this.page.error;
  readonly isLoading = this.page.isLoading;
  /** There are none at all, rather than none that match. */
  readonly isEmpty = computed(
    () => !this.isLoading() && !this.error() && !this.total() && !this.table.isNarrowed(),
  );
}
