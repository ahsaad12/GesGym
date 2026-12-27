import { Injectable, computed, inject } from '@angular/core';

import { I18nService } from '@core/i18n/i18n.service';
import { loader } from '@shared/api/loader';
import { ServerGroups } from '@shared/data-table/server-groups';
import { TableState } from '@shared/data-table/table-state';
import { MembersApi } from './members.api';

/** One page of the members list, and what the user searches and filters by. */
@Injectable()
export class MembersStore {
  private readonly api = inject(MembersApi);
  private readonly i18n = inject(I18nService);

  readonly table = new TableState();
  readonly groups = new ServerGroups(this.table, this.api);
  private readonly page = loader(this.table.params, (params) => this.api.list(params), {
    refreshOnReturn: true,
  });

  readonly members = computed(() => this.page.data()?.data);
  readonly total = computed(() => this.page.data()?.meta.total ?? 0);
  readonly plans = computed(() => this.page.data()?.filters.plans ?? []);
  readonly error = this.page.error;
  readonly isLoading = this.page.isLoading;
  /** The gym has no members at all, rather than none that match. */
  readonly isEmpty = computed(
    () => !this.isLoading() && !this.error() && !this.total() && !this.table.isNarrowed(),
  );
  readonly exportUrl = computed(() =>
    this.api.exportUrl({ ...this.table.criteria(), lang: this.i18n.language() }),
  );
}
