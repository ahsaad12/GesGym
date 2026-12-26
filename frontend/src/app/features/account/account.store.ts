import { Injectable, inject } from '@angular/core';
import { FormGroup } from '@angular/forms';

import { AuthStore } from '@core/auth/auth.store';
import { Action } from '@shared/api/action';
import { showServerErrors } from '@shared/forms/server-errors';
import { AccountApi } from './account.api';
import { PasswordChange } from './account.types';

/** The signed-in user, and the change of their password. */
@Injectable()
export class AccountStore {
  private readonly api = inject(AccountApi);
  private readonly change = new Action();

  private readonly auth = inject(AuthStore);

  readonly user = this.auth.user;
  readonly busy = this.change.busy;
  readonly error = this.change.error;

  changePassword(change: PasswordChange, form: FormGroup, done: () => void): void {
    this.change.run(
      this.api.changePassword(change),
      (user) => {
        this.auth.userChanged(user);
        done();
      },
      (error) => showServerErrors(form, error),
    );
  }
}
