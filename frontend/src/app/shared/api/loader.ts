import { Signal, effect, signal, untracked } from '@angular/core';
import { Observable } from 'rxjs';

export interface Loader<T> {
  /** The newest answer. It stays while another one is loading. */
  readonly data: Signal<T | undefined>;
  readonly error: Signal<unknown>;
  readonly isLoading: Signal<boolean>;
  reload(): void;
}

/**
 * Loads data for a store, and again when a signal read in `params` changes. A slow answer
 * for earlier params never replaces a newer one. Nothing is loaded while `params` returns
 * undefined.
 */
export function loader<P, T>(params: () => P | undefined, load: (params: P) => Observable<T>): Loader<T> {
  const data = signal<T | undefined>(undefined);
  const error = signal<unknown>(null);
  const isLoading = signal(true);
  const version = signal(0);

  effect((onCleanup) => {
    const current = params();
    version();
    if (current === undefined) return;
    isLoading.set(true);
    error.set(null);
    const request = untracked(() => load(current)).subscribe({
      next: (answer) => {
        data.set(answer);
        isLoading.set(false);
      },
      error: (failure: unknown) => {
        error.set(failure);
        isLoading.set(false);
      },
    });
    onCleanup(() => request.unsubscribe());
  });

  return {
    data: data.asReadonly(),
    error: error.asReadonly(),
    isLoading: isLoading.asReadonly(),
    reload: () => version.update((count) => count + 1),
  };
}
