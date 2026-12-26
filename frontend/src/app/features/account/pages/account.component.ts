import { Component, inject } from '@angular/core';
import {
  AbstractControl,
  NonNullableFormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';

import { I18nService } from '@core/i18n/i18n.service';
import { CheerService } from '@shared/cheer/cheer.service';
import { FieldErrorComponent } from '@shared/forms/field-error.component';
import { AccountStore } from '../account.store';

/** The signed-in user, and the form that changes their password. */
@Component({
  selector: 'app-account',
  imports: [FieldErrorComponent, ReactiveFormsModule],
  providers: [AccountStore],
  templateUrl: './account.component.html',
})
export class AccountComponent {
  readonly i18n = inject(I18nService);
  readonly store = inject(AccountStore);
  private readonly cheer = inject(CheerService);

  readonly form = inject(NonNullableFormBuilder).group(
    {
      current_password: ['', Validators.required],
      new_password: ['', [Validators.required, Validators.minLength(8), fitsBcrypt]],
      repeat: '',
    },
    { validators: repeated },
  );

  save(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const { repeat: _, ...change } = this.form.getRawValue();
    this.store.changePassword(change, this.form, () => {
      this.form.reset();
      this.cheer.show('password');
    });
  }
}

/** The server accepts 72 bytes. An Arabic letter takes two. */
function fitsBcrypt(control: AbstractControl<string>): ValidationErrors | null {
  return new TextEncoder().encode(control.value).length > 72 ? { tooLong: true } : null;
}

function repeated(form: AbstractControl<{ new_password: string; repeat: string }>): ValidationErrors | null {
  return form.value.new_password === form.value.repeat ? null : { notRepeated: true };
}
