import { Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';

import { I18nService } from '@core/i18n/i18n.service';
import { Currency, MoneyPipe } from '@shared/utils/money';
import { DayTotals } from '../dashboard.types';

const compact = new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 });

/** The next round number at or above a value: 1, 2, 5 or 10 times a power of ten. */
export function roundUp(value: number): number {
  const power = 10 ** Math.floor(Math.log10(value));
  return [1, 2, 5, 10].map((step) => step * power).find((round) => round >= value) ?? 10 * power;
}

/** Money received per day in one currency. Each bar opens that day's report. */
@Component({
  selector: 'app-income-chart',
  imports: [MoneyPipe, RouterLink],
  templateUrl: './income-chart.component.html',
  styleUrl: './income-chart.component.scss',
})
export class IncomeChartComponent {
  readonly i18n = inject(I18nService);

  readonly days = input.required<DayTotals[]>();
  readonly currency = input.required<Currency>();

  private readonly top = computed(() =>
    roundUp(Math.max(1, ...this.days().map((day) => day[this.currency()]))),
  );
  readonly ticks = computed(() =>
    [1, 0.5, 0].map((share) => ({ share, label: compact.format(this.top() * share) })),
  );
  readonly bars = computed(() =>
    this.days().map((totals, index, all) => ({
      day: totals.day,
      date: Number(totals.day.slice(8)),
      amount: totals[this.currency()],
      height: (totals[this.currency()] / this.top()) * 100,
      // Tooltips near an edge open towards the middle.
      side: index < all.length / 3 ? 'start' : index >= (all.length * 2) / 3 ? 'end' : 'center',
    })),
  );
}
