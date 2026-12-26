import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable, catchError, map, of, tap } from 'rxjs';

import { AuthApi } from './auth.api';
import { Credentials, User } from './auth.types';

/**
 * Tracks who is signed in. The session itself lives in an HttpOnly cookie that
 * scripts cannot read, so there is no token to store here.
 */
@Injectable({ providedIn: 'root' })
export class AuthStore {
  private readonly api = inject(AuthApi);
  private readonly currentUser = signal<User | null>(null);

  readonly user = this.currentUser.asReadonly();
  readonly isAuthenticated = computed(() => this.currentUser() !== null);

  /** Never fails: if the API is unreachable the visitor is treated as signed out. */
  restoreSession(): Observable<void> {
    return this.api.user().pipe(
      catchError(() => of(null)),
      map((user) => this.currentUser.set(user)),
    );
  }

  login(credentials: Credentials): Observable<void> {
    return this.api.login(credentials).pipe(map((user) => this.currentUser.set(user)));
  }

  logout(): Observable<unknown> {
    return this.api.logout().pipe(tap(() => this.currentUser.set(null)));
  }

  sessionExpired(): void {
    this.currentUser.set(null);
  }
}
