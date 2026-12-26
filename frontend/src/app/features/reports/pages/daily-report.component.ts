import { Component, computed, effect, inject, input } from '@angular/core';
import { Router, RouterLink } from '@angular/router';

import { I18nService } from '@core/i18n/i18n.service';
import { EmptyStateComponent } from '@shared/kilo/empty-state.component';
import { PAYMENT_METHODS } from '@shared/payments/payment.types';
import { addDays, today } from '@shared/utils/dates';
import { MoneyPipe } from '@shared/utils/money';
import { DailyReportStore } from '../daily-report.store';

/** Everything that happened on one day, ready to print. */
@Component({
  selector: 'app-daily-report',
  imports: [EmptyStateComponent, MoneyPipe, RouterLink],
  providers: [DailyReportStore],
  templateUrl: './daily-report.component.html',
})
export class DailyReportComponent {
  readonly i18n = inject(I18nService);
  readonly store = inject(DailyReportStore);
  private readonly router = inject(Router);

  /** From the address, so a report can be bookmarked. Today when missing. */
  readonly date = input<string>();
  readonly day = computed(() => this.date() || today());
  readonly isToday = computed(() => this.day() >= today());
  readonly methods = PAYMENT_METHODS;

  constructor() {
    effect(() => this.store.open(this.day()));
  }

  open(date: string): void {
    if (date) this.router.navigate([], { queryParams: { date } });
  }

  move(days: number): void {
    this.open(addDays(this.day(), days));
  }

  print(): void {
    window.print();
  }
}
