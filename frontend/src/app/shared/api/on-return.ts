import { DOCUMENT, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { filter, fromEvent, merge, throttleTime } from 'rxjs';

/**
 * Runs `action` when the person comes back to this tab or window. Something may have changed
 * in another one meanwhile. Coming back to a tab can also focus its window, which counts once.
 */
export function onReturn(action: () => void): void {
  const document = inject(DOCUMENT);
  merge(fromEvent(document, 'visibilitychange'), fromEvent(document.defaultView!, 'focus'))
    .pipe(
      filter(() => document.visibilityState === 'visible'),
      throttleTime(500),
      takeUntilDestroyed(),
    )
    .subscribe(action);
}
