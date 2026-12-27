import { Injectable, computed, inject, signal } from '@angular/core';

import { I18nService } from '@core/i18n/i18n.service';
import { loader } from '@shared/api/loader';
import { ServerGroups } from '@shared/data-table/server-groups';
import { TableState } from '@shared/data-table/table-state';
import { today } from '@shared/utils/dates';
import { PaymentsApi } from './payments.api';

/** One page of the payments of a period, by default this month so far. */
@Injectable()
export class PaymentsStore {
  private readonly api = inject(PaymentsApi);
  private readonly i18n = inject(I18nService);

  readonly from = signal(today().slice(0, 8) + '01');
  readonly to = signal(today());
  readonly table = new TableState();
  readonly groups = new ServerGroups(this.table, this.api, () => ({
    from: this.from(),
    to: this.to(),
    ...this.table.criteria(),
  }));
  private readonly page = loader(
    () => ({ from: this.from(), to: this.to(), ...this.table.params() }),
    (params) => this.api.list(params),
    { refreshOnReturn: true },
  );

  readonly payments = computed(() => this.page.data()?.data);
  readonly total = computed(() => this.page.data()?.meta.total ?? 0);
  readonly totals = computed(() => this.page.data()?.totals ?? { USD: 0, LBP: 0 });
  readonly choices = computed(() => this.page.data()?.filters ?? { plans: [], recorders: [] });
  readonly error = this.page.error;
  readonly isLoading = this.page.isLoading;
  /** Nothing was paid in the period, rather than nothing that matches. */
  readonly isEmpty = computed(
    () => !this.isLoading() && !this.error() && !this.total() && !this.table.isNarrowed(),
  );
  readonly exportUrl = computed(() =>
    this.api.exportUrl({
      from: this.from(),
      to: this.to(),
      ...this.table.criteria(),
      lang: this.i18n.language(),
    }),
  );

  setPeriod(from: string, to: string): void {
    this.from.set(from);
    this.to.set(to);
    // The menus only list what occurs in the period, so an old choice may be missing there.
    this.table.setFilter('plan_id', '');
    this.table.setFilter('recorded_by', '');
  }

  reload(): void {
    this.page.reload();
    this.groups.reload();
  }
}
