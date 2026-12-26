import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { PasswordChange } from './account.types';

@Injectable({ providedIn: 'root' })
export class AccountApi {
  private readonly http = inject(HttpClient);

  /** Other browsers of this user are signed out. */
  changePassword(change: PasswordChange): Observable<unknown> {
    return this.http.put('/api/user/password', change);
  }
}
