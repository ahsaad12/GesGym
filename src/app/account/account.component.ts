import { Component, inject, signal } from '@angular/core';
import {
  AbstractControl,
  NonNullableFormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';

import { I18nService } from '../core/i18n/i18n.service';
import { AuthService } from '../core/services/auth.service';
import { CheerService } from '../shared/cheer.service';

/** The signed-in user, and the form that changes their password. */
@Component({
  selector: 'app-account',
  imports: [ReactiveFormsModule],
  templateUrl: './account.component.html',
})
export class AccountComponent {
  readonly i18n = inject(I18nService);
  private readonly auth = inject(AuthService);
  private readonly cheer = inject(CheerService);

  readonly user = this.auth.user;
  readonly form = inject(NonNullableFormBuilder).group(
    {
      current: ['', Validators.required],
      new: ['', [Validators.required, Validators.minLength(8), fitsBcrypt]],
      repeat: '',
    },
    { validators: repeated },
  );
  readonly saving = signal(false);
  readonly error = signal('');

  save(): void {
    if (this.saving()) return;
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.saving.set(true);
    this.error.set('');
    const { current, new: password } = this.form.getRawValue();
    this.auth.changePassword(current, password).subscribe({
      next: () => {
        this.saving.set(false);
        this.form.reset();
        this.cheer.show('password');
      },
      error: (error: unknown) => {
        this.saving.set(false);
        this.error.set(this.i18n.error(error));
      },
    });
  }
}

/** The server accepts 72 bytes. An Arabic letter takes two. */
function fitsBcrypt(control: AbstractControl<string>): ValidationErrors | null {
  return new TextEncoder().encode(control.value).length > 72 ? { tooLong: true } : null;
}

function repeated(form: AbstractControl<{ new: string; repeat: string }>): ValidationErrors | null {
  return form.value.new === form.value.repeat ? null : { notRepeated: true };
}
