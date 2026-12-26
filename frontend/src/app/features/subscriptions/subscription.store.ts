import { Injectable, computed, inject, signal } from '@angular/core';
import { FormGroup } from '@angular/forms';

import { Action } from '@shared/api/action';
import { loader } from '@shared/api/loader';
import { showServerErrors } from '@shared/forms/server-errors';
import { SubscriptionsApi } from './subscriptions.api';
import { SubscriptionChange } from './subscriptions.types';

/** The subscription in the form. */
@Injectable()
export class SubscriptionStore {
  private readonly api = inject(SubscriptionsApi);
  private readonly change = new Action();
  private readonly id = signal<number | undefined>(undefined);
  private readonly loaded = loader(this.id, (id) => this.api.get(id));

  readonly subscription = this.loaded.data;
  readonly isLoading = this.loaded.isLoading;
  readonly busy = this.change.busy;
  readonly error = computed(() => this.change.error() ?? this.loaded.error());

  open(id: number): void {
    this.id.set(id);
  }

  save(change: SubscriptionChange, form: FormGroup, done: () => void): void {
    this.change.run(this.api.update(this.id()!, change), done, (error) =>
      showServerErrors(form, error),
    );
  }
}
