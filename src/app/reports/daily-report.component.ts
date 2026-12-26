import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Subscription } from 'rxjs';

import { I18nService } from '../core/i18n/i18n.service';
import { addDays, today } from '../core/dates';
import { PaymentMethod } from '../core/models/payment';
import { DailyReport } from '../core/models/report';
import { MoneyPipe } from '../core/money';
import { ReportService } from '../core/services/report.service';
import { EmptyStateComponent } from '../shared/empty-state.component';

/** Everything that happened on one day, ready to print. */
@Component({
  selector: 'app-daily-report',
  imports: [EmptyStateComponent, MoneyPipe, RouterLink],
  templateUrl: './daily-report.component.html',
})
export class DailyReportComponent {
  readonly i18n = inject(I18nService);
  private readonly service = inject(ReportService);
  private readonly router = inject(Router);
  private request?: Subscription;

  /** From the address, so a report can be bookmarked. Today when missing. */
  readonly date = input<string>();
  readonly day = computed(() => this.date() || today());
  readonly isToday = computed(() => this.day() >= today());
  readonly methods: PaymentMethod[] = ['cash', 'card', 'transfer'];
  readonly report = signal<DailyReport | null>(null);
  readonly error = signal('');
  readonly isEmpty = computed(() => {
    const report = this.report();
    return (
      !!report &&
      !report.payments.length &&
      !report.new_subscriptions.length &&
      !report.new_members.length
    );
  });

  constructor() {
    effect(() => this.load(this.day()));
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

  private load(day: string): void {
    // A slow answer for an earlier day must not replace a newer one.
    this.request?.unsubscribe();
    this.report.set(null);
    this.error.set('');
    this.request = this.service.daily(day).subscribe({
      next: (report) => this.report.set(report),
      error: (error: unknown) => this.error.set(this.i18n.error(error)),
    });
  }
}
