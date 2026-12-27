import { Injectable, computed, inject } from '@angular/core';

import { loader } from '@shared/api/loader';
import { Currency } from '@shared/utils/money';
import { DashboardApi } from './dashboard.api';

@Injectable()
export class DashboardStore {
  private readonly api = inject(DashboardApi);
  private readonly answer = loader(
    () => true,
    () => this.api.get(),
    { refreshOnReturn: true },
  );

  readonly data = this.answer.data;
  readonly error = this.answer.error;
  readonly isLoading = this.answer.isLoading;
  /** Currencies without any income in the period get no chart. */
  readonly currencies = computed(() =>
    (['USD', 'LBP'] satisfies Currency[]).filter((currency) =>
      this.data()?.days.some((day) => day[currency] > 0),
    ),
  );
}
