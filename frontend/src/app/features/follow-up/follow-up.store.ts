import { Injectable, computed, inject, signal } from '@angular/core';

import { loader } from '@shared/api/loader';
import { FollowUpApi } from './follow-up.api';

/** Members to contact, and how far ahead to look. */
@Injectable()
export class FollowUpStore {
  private readonly api = inject(FollowUpApi);

  readonly days = signal(7);
  private readonly lists = loader(this.days, (days) => this.api.get(days), {
    refreshOnReturn: true,
  });

  readonly error = this.lists.error;
  readonly isLoading = this.lists.isLoading;
  /** Nothing after a failure, because the lists may belong to other days. */
  readonly result = computed(() => (this.error() ? undefined : this.lists.data()));

  reload(): void {
    this.lists.reload();
  }
}
