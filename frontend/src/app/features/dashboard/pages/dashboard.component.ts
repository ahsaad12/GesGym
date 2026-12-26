import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';

import { I18nService } from '@core/i18n/i18n.service';
import { EmptyStateComponent } from '@shared/kilo/empty-state.component';
import { BalancePipe, MoneyPipe } from '@shared/utils/money';
import { DashboardStore } from '../dashboard.store';
import { IncomeChartComponent } from './income-chart.component';

/** How the gym is doing right now. */
@Component({
  selector: 'app-dashboard',
  imports: [BalancePipe, EmptyStateComponent, IncomeChartComponent, MoneyPipe, RouterLink],
  providers: [DashboardStore],
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.scss',
})
export class DashboardComponent {
  readonly i18n = inject(I18nService);
  readonly store = inject(DashboardStore);
}
