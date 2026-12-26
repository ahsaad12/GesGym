import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map, switchMap } from 'rxjs';

import { Data } from '@shared/api/api.types';
import { Credentials, User } from './auth.types';

@Injectable({ providedIn: 'root' })
export class AuthApi {
  private readonly http = inject(HttpClient);

  user(): Observable<User> {
    return this.http.get<Data<User>>('/api/user').pipe(map(({ data }) => data));
  }

  /** Laravel first sets the XSRF-TOKEN cookie, which Angular sends back as a header. */
  login(credentials: Credentials): Observable<User> {
    return this.http.get('/sanctum/csrf-cookie').pipe(
      switchMap(() => this.http.post<Data<User>>('/api/login', credentials)),
      map(({ data }) => data),
    );
  }

  logout(): Observable<unknown> {
    return this.http.post('/api/logout', {});
  }
}
