import { Injectable, computed, inject, signal } from '@angular/core';
import { FormGroup } from '@angular/forms';

import { Action } from '@shared/api/action';
import { loader } from '@shared/api/loader';
import { showServerErrors } from '@shared/forms/server-errors';
import { PlansApi } from './plans.api';
import { Plan, PlanInput } from './plans.types';

/** All plans, and the one being edited. */
@Injectable()
export class PlansStore {
  private readonly api = inject(PlansApi);
  private readonly change = new Action();
  private readonly list = loader(
    () => true,
    () => this.api.list(),
    { refreshOnReturn: true },
  );

  readonly plans = this.list.data;
  readonly isLoading = this.list.isLoading;
  readonly busy = this.change.busy;
  readonly error = computed(() => this.change.error() ?? this.list.error());
  /** The plan in the form, or null when the form adds a new one. */
  readonly editing = signal<Plan | null>(null);

  save(input: PlanInput, form: FormGroup, done: () => void): void {
    this.change.run(
      this.api.save(input, this.editing()?.id),
      () => {
        done();
        this.list.reload();
      },
      (error) => showServerErrors(form, error),
    );
  }

  delete(id: number, done: () => void): void {
    this.change.run(this.api.delete(id), () => {
      done();
      this.list.reload();
    });
  }
}
