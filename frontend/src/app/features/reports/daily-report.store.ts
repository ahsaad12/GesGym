import { Injectable, computed, inject, signal } from '@angular/core';

import { loader } from '@shared/api/loader';
import { ReportsApi } from './reports.api';

/** Everything that happened on one day. */
@Injectable()
export class DailyReportStore {
  private readonly api = inject(ReportsApi);
  private readonly day = signal<string | undefined>(undefined);
  private readonly answer = loader(this.day, (day) => this.api.daily(day), {
    refreshOnReturn: true,
  });

  readonly error = this.answer.error;
  readonly isLoading = this.answer.isLoading;
  /** Only when it belongs to the chosen day. */
  readonly report = computed(() =>
    this.isLoading() || this.error() ? undefined : this.answer.data(),
  );
  readonly isEmpty = computed(() => {
    const report = this.report();
    return (
      !!report &&
      !report.payments.length &&
      !report.new_subscriptions.length &&
      !report.new_members.length
    );
  });

  open(day: string): void {
    this.day.set(day);
  }
}
