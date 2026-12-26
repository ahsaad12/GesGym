import { signal } from '@angular/core';
import { Observable } from 'rxjs';

/** Sends one change at a time for a store, and remembers whether it failed. */
export class Action {
  private readonly busySignal = signal(false);
  private readonly errorSignal = signal<unknown>(null);

  readonly busy = this.busySignal.asReadonly();
  readonly error = this.errorSignal.asReadonly();

  /** `failed` may handle the error itself, and returns what is left for the page to show. */
  run<T>(
    change: Observable<T>,
    done: (answer: T) => void,
    failed: (error: unknown) => unknown = (error) => error,
  ): void {
    if (this.busySignal()) return;
    this.busySignal.set(true);
    this.errorSignal.set(null);
    change.subscribe({
      next: (answer) => {
        this.busySignal.set(false);
        done(answer);
      },
      error: (error: unknown) => {
        this.busySignal.set(false);
        this.errorSignal.set(failed(error));
      },
    });
  }

  clearError(): void {
    this.errorSignal.set(null);
  }
}
