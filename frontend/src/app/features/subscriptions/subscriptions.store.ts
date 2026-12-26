import { Injectable, computed, inject } from '@angular/core';

import { loader } from '@shared/api/loader';
import { TableState } from '@shared/data-table/table-state';
import { SubscriptionsApi } from './subscriptions.api';

/** One page of the subscriptions of all members. */
@Injectable()
export class SubscriptionsStore {
  private readonly api = inject(SubscriptionsApi);

  readonly table = new TableState();
  private readonly page = loader(this.table.params, (params) => this.api.list(params));

  readonly subscriptions = computed(() => this.page.data()?.data);
  readonly total = computed(() => this.page.data()?.meta.total ?? 0);
  readonly plans = computed(() => this.page.data()?.filters.plans ?? []);
  readonly error = this.page.error;
  readonly isLoading = this.page.isLoading;
  /** There are none at all, rather than none that match. */
  readonly isEmpty = computed(
    () => !this.isLoading() && !this.error() && !this.total() && !this.table.isNarrowed(),
  );
}
