import { Component, ElementRef, computed, inject, signal, viewChild } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { flexRenderComponent } from '@tanstack/angular-table';
import { Observable } from 'rxjs';

import { I18nService } from '../core/i18n/i18n.service';
import { DurationUnit, Plan } from '../core/models/plan';
import { Currency, formatMoney } from '../core/money';
import { PlanService } from '../core/services/plan.service';
import { CheerKey, CheerService } from '../shared/cheer.service';
import { createDataTableColumnHelper } from '../shared/data-table/data-table-features';
import { DataTableComponent } from '../shared/data-table/data-table.component';
import { EmptyStateComponent } from '../shared/empty-state.component';
import { PlanActionsComponent } from './plan-actions.component';

const column = createDataTableColumnHelper<Plan>();

@Component({
  selector: 'app-plans',
  imports: [DataTableComponent, EmptyStateComponent, ReactiveFormsModule],
  templateUrl: './plans.component.html',
})
export class PlansComponent {
  readonly i18n = inject(I18nService);
  private readonly cheer = inject(CheerService);
  private readonly service = inject(PlanService);
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly nameBox = viewChild.required<ElementRef<HTMLInputElement>>('nameBox');

  readonly plans = signal<Plan[] | null>(null);
  /** The plan in the form, or null when the form adds a new one. */
  readonly editing = signal<Plan | null>(null);
  readonly busy = signal(false);
  readonly error = signal<unknown>(null);
  readonly form = this.fb.group({
    name: ['', [Validators.required, Validators.maxLength(100)]],
    price: [0, [Validators.required, Validators.min(0)]],
    currency: this.fb.control<Currency>('USD'),
    duration_count: [1, [Validators.required, Validators.min(1), Validators.max(1000)]],
    duration_unit: this.fb.control<DurationUnit>('month'),
    is_active: true,
  });
  readonly planId = (plan: Plan) => String(plan.id);
  readonly columns = computed(() => {
    const t = this.i18n.texts();
    const busy = this.busy();
    return column.columns([
      column.accessor('name', { header: t.name, meta: { class: 'wrap' } }),
      column.accessor((plan) => t.duration(plan.duration_count, plan.duration_unit), {
        id: 'duration',
        header: t.lasts,
        sortFn: (a, b) => approximateDays(a.original) - approximateDays(b.original),
      }),
      column.accessor((plan) => (plan.is_active ? 'yes' : 'no'), {
        id: 'for_sale',
        header: t.forSale,
        cell: (info) => t[info.getValue()],
        meta: { text: (value) => t[value as 'yes' | 'no'] },
        enableGlobalFilter: false,
      }),
      this.priceColumn('USD'),
      this.priceColumn('LBP'),
      column.display({
        id: 'actions',
        header: t.actions,
        meta: { class: 'row-actions' },
        cell: ({ row: { original } }) =>
          flexRenderComponent(PlanActionsComponent, {
            inputs: { name: original.name, busy },
            outputs: { edit: () => this.edit(original), delete: () => this.delete(original) },
          }),
      }),
    ]);
  });

  constructor() {
    this.load();
  }

  edit(plan: Plan): void {
    this.editing.set(plan);
    const { id, ...values } = plan;
    this.form.reset(values);
    // The form is above the table and may be out of view.
    this.nameBox().nativeElement.focus();
  }

  cancel(): void {
    this.editing.set(null);
    this.form.reset();
  }

  save(): void {
    this.run(this.service.save(this.form.getRawValue(), this.editing()?.id), 'plan');
  }

  delete(plan: Plan): void {
    if (confirm(this.i18n.texts().confirmDelete(plan.name))) {
      this.run(this.service.delete(plan.id));
    }
  }

  /** Each currency has its own column, so prices are only sorted within one currency. */
  private priceColumn(currency: Currency) {
    return column.accessor((plan) => (plan.currency === currency ? plan.price : undefined), {
      id: currency,
      header: `${this.i18n.texts().price} (${currency})`,
      cell: (info) => {
        const price = info.getValue();
        return price === undefined ? '' : formatMoney(price, currency);
      },
      meta: { class: 'number' },
      sortFn: 'basic',
      sortUndefined: 'last',
    });
  }

  private run(change: Observable<unknown>, cheer?: CheerKey): void {
    this.busy.set(true);
    this.error.set(null);
    change.subscribe({
      next: () => {
        this.busy.set(false);
        if (cheer) this.cheer.show(cheer);
        this.cancel();
        this.load();
      },
      error: (error: unknown) => {
        this.busy.set(false);
        this.error.set(error);
      },
    });
  }

  private load(): void {
    this.service.list().subscribe({
      next: (plans) => this.plans.set(plans),
      error: (error: unknown) => this.error.set(error),
    });
  }
}

/** Only for sorting: 1 month comes after 28 days and before 40 days. */
function approximateDays(plan: Plan): number {
  return plan.duration_count * (plan.duration_unit === 'month' ? 30.4 : 1);
}
