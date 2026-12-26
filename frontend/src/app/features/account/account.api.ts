import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';

import { User } from '@core/auth/auth.types';
import { Data } from '@shared/api/api.types';
import { PasswordChange } from './account.types';

@Injectable({ providedIn: 'root' })
export class AccountApi {
  private readonly http = inject(HttpClient);

  /** Other browsers of this user are signed out. */
  changePassword(change: PasswordChange): Observable<User> {
    return this.http
      .put<Data<User>>('/api/user/password', change)
      .pipe(map(({ data }) => data));
  }
}
