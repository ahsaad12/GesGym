import { Component, inject } from '@angular/core';
import {
  AbstractControl,
  NonNullableFormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { Router } from '@angular/router';

import { I18nService } from '@core/i18n/i18n.service';
import { CheerService } from '@shared/cheer/cheer.service';
import { FieldErrorComponent } from '@shared/forms/field-error.component';
import { fitsBcrypt } from '@shared/forms/password';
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
  private readonly router = inject(Router);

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
    const isFirst = this.store.user()?.must_change_password;
    this.store.changePassword(change, this.form, () => {
      this.form.reset();
      this.cheer.show('password');
      if (isFirst) this.router.navigate(['/']);
    });
  }
}

function repeated(
  form: AbstractControl<{ new_password: string; repeat: string }>,
): ValidationErrors | null {
  return form.value.new_password === form.value.repeat
    ? null
    : { notRepeated: true };
}
