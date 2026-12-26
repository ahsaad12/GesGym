import { Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Observable } from 'rxjs';

import { I18nService } from '../core/i18n/i18n.service';
import { DurationUnit, Plan } from '../core/models/plan';
import { Currency, MoneyPipe } from '../core/money';
import { PlanService } from '../core/services/plan.service';
import { CheerKey, CheerService } from '../shared/cheer.service';
import { EmptyStateComponent } from '../shared/empty-state.component';

@Component({
  selector: 'app-plans',
  imports: [EmptyStateComponent, MoneyPipe, ReactiveFormsModule],
  templateUrl: './plans.component.html',
})
export class PlansComponent {
  readonly i18n = inject(I18nService);
  private readonly cheer = inject(CheerService);
  private readonly service = inject(PlanService);
  private readonly fb = inject(NonNullableFormBuilder);

  readonly plans = signal<Plan[] | null>(null);
  /** The plan in the form, or null when the form adds a new one. */
  readonly editing = signal<Plan | null>(null);
  readonly busy = signal(false);
  readonly error = signal('');
  readonly form = this.fb.group({
    name: ['', [Validators.required, Validators.maxLength(100)]],
    price: [0, [Validators.required, Validators.min(0)]],
    currency: this.fb.control<Currency>('USD'),
    duration_count: [1, [Validators.required, Validators.min(1), Validators.max(1000)]],
    duration_unit: this.fb.control<DurationUnit>('month'),
    is_active: true,
  });

  constructor() {
    this.load();
  }

  edit(plan: Plan): void {
    this.editing.set(plan);
    const { id, ...values } = plan;
    this.form.reset(values);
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

  private run(change: Observable<unknown>, cheer?: CheerKey): void {
    this.busy.set(true);
    this.error.set('');
    change.subscribe({
      next: () => {
        this.busy.set(false);
        if (cheer) this.cheer.show(cheer);
        this.cancel();
        this.load();
      },
      error: (error: unknown) => {
        this.busy.set(false);
        this.error.set(this.i18n.error(error));
      },
    });
  }

  private load(): void {
    this.service.list().subscribe({
      next: (plans) => this.plans.set(plans),
      error: (error: unknown) => this.error.set(this.i18n.error(error)),
    });
  }
}
