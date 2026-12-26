import { Injectable, computed, inject, signal } from '@angular/core';
import { FormGroup } from '@angular/forms';

import { AuthStore } from '@core/auth/auth.store';
import { Action } from '@shared/api/action';
import { loader } from '@shared/api/loader';
import { showServerErrors } from '@shared/forms/server-errors';
import { PrivateClassesApi } from './private-classes.api';

/** One package with its classes, and the changes to them. */
@Injectable()
export class PackageStore {
  private readonly api = inject(PrivateClassesApi);
  private readonly change = new Action();
  private readonly id = signal<number | undefined>(undefined);
  private readonly loaded = loader(this.id, (id) => this.api.get(id));

  readonly isAdmin = inject(AuthStore).isAdmin;
  /** Only admins move a package to another coach. */
  private readonly choices = loader(
    () => this.isAdmin() || undefined,
    () => this.api.coaches(),
  );

  readonly package = this.loaded.data;
  readonly isLoading = this.loaded.isLoading;
  readonly left = computed(() => {
    const it = this.package();
    return it ? it.class_count - it.classes_done : 0;
  });
  readonly otherCoaches = computed(() =>
    (this.choices.data() ?? []).filter(({ id }) => id !== this.package()?.coach_id),
  );
  readonly busy = this.change.busy;
  readonly error = computed(
    () => this.change.error() ?? this.loaded.error() ?? this.choices.error(),
  );

  open(id: number): void {
    this.id.set(id);
  }

  record(heldOn: string, form: FormGroup, done: () => void): void {
    this.change.run(
      this.api.record(this.id()!, heldOn),
      () => {
        done();
        this.loaded.reload();
      },
      (error) => showServerErrors(form, error),
    );
  }

  deleteClass(id: number): void {
    this.change.run(this.api.deleteClass(id), () => this.loaded.reload());
  }

  changeCoach(coachId: number): void {
    this.change.run(this.api.changeCoach(this.id()!, coachId), () => this.loaded.reload());
  }
}
