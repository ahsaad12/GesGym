import { DOCUMENT, Injectable, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { fromEvent, merge } from 'rxjs';

import { loader } from '@shared/api/loader';
import { FollowUpApi } from './follow-up.api';

/** Members to contact, and how far ahead to look. */
@Injectable()
export class FollowUpStore {
  private readonly api = inject(FollowUpApi);

  readonly days = signal(7);
  private readonly lists = loader(this.days, (days) => this.api.get(days));

  readonly error = this.lists.error;
  readonly isLoading = this.lists.isLoading;
  /** Nothing after a failure, because the lists may belong to other days. */
  readonly result = computed(() => (this.error() ? undefined : this.lists.data()));

  constructor() {
    // A payment or renewal may have been added in another tab or window meanwhile.
    const document = inject(DOCUMENT);
    merge(fromEvent(document, 'visibilitychange'), fromEvent(document.defaultView!, 'focus'))
      .pipe(takeUntilDestroyed())
      .subscribe(() => {
        if (document.visibilityState === 'visible' && !this.isLoading()) this.lists.reload();
      });
  }
}
