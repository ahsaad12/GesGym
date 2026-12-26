import { DecimalPipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Observable } from 'rxjs';

import { apiErrorMessage } from '../core/api-error';
import { DurationUnit, Plan } from '../core/models/plan';
import { PlanService } from '../core/services/plan.service';

@Component({
  selector: 'app-plans',
  imports: [DecimalPipe, ReactiveFormsModule],
  templateUrl: './plans.component.html',
})
export class PlansComponent {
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
    this.run(this.service.save(this.form.getRawValue(), this.editing()?.id));
  }

  delete(plan: Plan): void {
    if (confirm(`Delete the ${plan.name} plan?`)) {
      this.run(this.service.delete(plan.id));
    }
  }

  private run(change: Observable<unknown>): void {
    this.busy.set(true);
    this.error.set('');
    change.subscribe({
      next: () => {
        this.busy.set(false);
        this.cancel();
        this.load();
      },
      error: (error: unknown) => {
        this.busy.set(false);
        this.error.set(apiErrorMessage(error));
      },
    });
  }

  private load(): void {
    this.service.list().subscribe({
      next: (plans) => this.plans.set(plans),
      error: (error: unknown) => this.error.set(apiErrorMessage(error)),
    });
  }
}
