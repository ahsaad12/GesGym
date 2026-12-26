import { Component, computed, input } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { AbstractControl } from '@angular/forms';
import { switchMap } from 'rxjs';

/** What is wrong with a form field: the server's message, or else `message`. */
@Component({
  selector: 'app-field-error',
  template: `
    @if (text(); as text) {
      <p class="error">{{ text }}</p>
    }
  `,
})
export class FieldErrorComponent {
  readonly control = input.required<AbstractControl>();
  /** Shown when the field is invalid and the user has left it. */
  readonly message = input('');

  private readonly change = toSignal(
    toObservable(this.control).pipe(switchMap((control) => control.events)),
  );
  readonly text = computed(() => {
    this.change();
    const { touched, invalid, errors } = this.control();
    if (!touched || !invalid) return '';
    return (errors?.['server'] as string | undefined) ?? this.message();
  });
}
