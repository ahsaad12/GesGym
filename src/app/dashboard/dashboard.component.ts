import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

import { I18nService } from '../core/i18n/i18n.service';
import { Dashboard } from '../core/models/report';
import { BalancePipe, Currency, MoneyPipe } from '../core/money';
import { ReportService } from '../core/services/report.service';
import { EmptyStateComponent } from '../shared/empty-state.component';
import { IncomeChartComponent } from './income-chart.component';

/** How the gym is doing right now. */
@Component({
  selector: 'app-dashboard',
  imports: [BalancePipe, EmptyStateComponent, IncomeChartComponent, MoneyPipe, RouterLink],
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.scss',
})
export class DashboardComponent {
  readonly i18n = inject(I18nService);

  readonly data = signal<Dashboard | null>(null);
  readonly error = signal('');
  /** Currencies without any income in the period get no chart. */
  readonly currencies = computed(() =>
    (['USD', 'LBP'] satisfies Currency[]).filter((currency) =>
      this.data()?.days.some((day) => day[currency] > 0),
    ),
  );

  constructor() {
    inject(ReportService)
      .dashboard()
      .subscribe({
        next: (data) => this.data.set(data),
        error: (error: unknown) => this.error.set(this.i18n.error(error)),
      });
  }
}
