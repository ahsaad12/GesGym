import { Component, ElementRef, computed, inject, viewChild } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { flexRenderComponent } from '@tanstack/angular-table';

import { I18nService } from '@core/i18n/i18n.service';
import { Currency, formatMoney } from '@shared/utils/money';
import { CheerService } from '@shared/cheer/cheer.service';
import { createDataTableColumnHelper } from '@shared/data-table/data-table-features';
import { DataTableComponent } from '@shared/data-table/data-table.component';
import { FieldErrorComponent } from '@shared/forms/field-error.component';
import { EmptyStateComponent } from '@shared/kilo/empty-state.component';
import { PlansStore } from '../plans.store';
import { DurationUnit, Plan } from '../plans.types';
import { PlanActionsComponent } from './plan-actions.component';

const column = createDataTableColumnHelper<Plan>();

@Component({
  selector: 'app-plans',
  imports: [DataTableComponent, EmptyStateComponent, FieldErrorComponent, ReactiveFormsModule],
  providers: [PlansStore],
  templateUrl: './plans.component.html',
})
export class PlansComponent {
  readonly i18n = inject(I18nService);
  readonly store = inject(PlansStore);
  private readonly cheer = inject(CheerService);
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly nameBox = viewChild.required<ElementRef<HTMLInputElement>>('nameBox');

  readonly form = this.fb.group({
    name: ['', [Validators.required, Validators.maxLength(100)]],
    price: [0, [Validators.required, Validators.min(0)]],
    currency: this.fb.control<Currency>('USD'),
    duration_count: [1, [Validators.required, Validators.min(1), Validators.max(1000)]],
    duration_unit: this.fb.control<DurationUnit>('month'),
    class_count: this.fb.control<number | null>(null, [Validators.min(1), Validators.max(1000)]),
    is_active: true,
  });
  readonly planId = (plan: Plan) => String(plan.id);
  readonly columns = computed(() => {
    const t = this.i18n.texts();
    const busy = this.store.busy();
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
      column.accessor((plan) => plan.class_count ?? undefined, {
        id: 'classes',
        header: t.titles.privateClasses,
        meta: { class: 'number' },
        sortFn: 'basic',
        sortUndefined: 'last',
      }),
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

  edit(plan: Plan): void {
    this.store.editing.set(plan);
    const { id, ...values } = plan;
    this.form.reset(values);
    // The form is above the table and may be out of view.
    this.nameBox().nativeElement.focus();
  }

  cancel(): void {
    this.store.editing.set(null);
    this.form.reset();
  }

  save(): void {
    this.store.save(this.form.getRawValue(), this.form, () => {
      this.cheer.show('plan');
      this.cancel();
    });
  }

  delete(plan: Plan): void {
    if (confirm(this.i18n.texts().confirmDelete(plan.name))) {
      this.store.delete(plan.id, () => this.cancel());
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
}

/** Only for sorting: 1 month comes after 28 days and before 40 days. */
function approximateDays(plan: Plan): number {
  return plan.duration_count * (plan.duration_unit === 'month' ? 30.4 : 1);
}
