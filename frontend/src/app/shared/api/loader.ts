import { Signal, effect, signal, untracked } from '@angular/core';
import { Observable, Subscription } from 'rxjs';

import { onReturn } from './on-return';

export interface Loader<T> {
  /** The newest answer. It stays while another one is loading. */
  readonly data: Signal<T | undefined>;
  readonly error: Signal<unknown>;
  readonly isLoading: Signal<boolean>;
  reload(): void;
}

export interface LoaderOptions {
  /**
   * Also loads when the person comes back to the tab, without showing that it is loading.
   * Not for data that fills a form: that could replace what the person typed.
   */
  refreshOnReturn?: boolean;
}

/**
 * Loads data for a store, and again when a signal read in `params` changes. A slow answer
 * for earlier params never replaces a newer one. Nothing is loaded while `params` returns
 * undefined.
 */
export function loader<P, T>(
  params: () => P | undefined,
  load: (params: P) => Observable<T>,
  { refreshOnReturn = false }: LoaderOptions = {},
): Loader<T> {
  const data = signal<T | undefined>(undefined);
  const error = signal<unknown>(null);
  const isLoading = signal(true);
  const version = signal(0);
  let request: Subscription | undefined;

  const start = (current: P) => {
    request?.unsubscribe();
    request = load(current).subscribe({
      next: (answer) => {
        data.set(answer);
        error.set(null);
        isLoading.set(false);
      },
      error: (failure: unknown) => {
        error.set(failure);
        isLoading.set(false);
      },
    });
  };

  effect((onCleanup) => {
    const current = params();
    version();
    if (current === undefined) return;
    isLoading.set(true);
    error.set(null);
    untracked(() => start(current));
    onCleanup(() => request?.unsubscribe());
  });

  if (refreshOnReturn) {
    onReturn(() => {
      const current = params();
      if (current !== undefined && !isLoading()) start(current);
    });
  }

  return {
    data: data.asReadonly(),
    error: error.asReadonly(),
    isLoading: isLoading.asReadonly(),
    reload: () => version.update((count) => count + 1),
  };
}
